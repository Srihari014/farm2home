import os
import re
import logging
from typing import Dict, Any, Optional, List
from sqlalchemy.orm import Session
from sqlalchemy import func, desc, or_
from app.core.config import settings
from app.database.models import User, Order, Product, SellerProfile, Review, Category
from app.ai.price_prediction import analyze_market_price
from app.ai.contextual_assistant import generate_contextual_response

logger = logging.getLogger("farm2home.ai.assistant")

# =============================================================================
# GEMINI GENERATIVE AI (LLM) INTEGRATION WITH LIVE DATABASE RAG GROUNDING
# =============================================================================

def _build_rag_context(current_user: Optional[User], db: Session, query: str = '') -> str:
    """Collects real-time grounding context from MySQL database for the LLM prompt."""
    context_lines = []

    # 1. Active Products & Current Farm Prices
    prods = db.query(Product).filter(
        Product.is_available == True,
        Product.is_approved == True,
        Product.stock_quantity > 0,
    ).all()
    if prods:
        query_terms = {word for word in re.findall(r"[a-z0-9]+", (query or "").lower()) if len(word) > 2}

        def relevance(product: Product) -> int:
            name = (product.name or "").lower()
            description = (product.description or "").lower()
            category = product.category.name.lower() if product.category else ""
            return (
                sum(4 for term in query_terms if term in name)
                + sum(2 for term in query_terms if term in category)
                + sum(1 for term in query_terms if term in description)
            )

        ranked_products = sorted(prods, key=relevance, reverse=True)
        prod_strs = [
            f"- {p.name} ({p.category.name if p.category else 'Produce'}): Rs.{p.price_per_unit}/{p.unit}, "
            f"stock {p.stock_quantity}{p.unit}, farm {p.seller.farm_name if p.seller else 'not listed'}"
            for p in ranked_products[:10]
        ]
        context_lines.append("AVAILABLE HARVEST IN MARKETPLACE:\n" + "\n".join(prod_strs))

    # 2. Approved Farmers & Farm Locations
    sellers = db.query(SellerProfile).filter(SellerProfile.status == "APPROVED").all()
    if sellers:
        seller_strs = [
            f"• {s.farm_name} (Farmer ID {s.id}) at {s.village_town or s.district}, {s.state}. Crops: {s.main_crops or 'Organic produce'}. Delivery radius: {s.delivery_radius_km}km."
            for s in sellers[:5]
        ]
        context_lines.append("VERIFIED LOCAL PRODUCERS:\n" + "\n".join(seller_strs))

    # 3. Logged-in User Information
    if current_user:
        context_lines.append(f"AUTHENTICATED USER: Name: {current_user.full_name}, Role: {current_user.role}")
        if current_user.role == "CONSUMER":
            recent_order = db.query(Order).filter(Order.consumer_id == current_user.id).order_by(desc(Order.created_at)).first()
            if recent_order:
                context_lines.append(f"USER LATEST ORDER: #{recent_order.order_number}, Status: {recent_order.status}, Delivery Date: {recent_order.scheduled_delivery_date} ({recent_order.scheduled_delivery_time_slot}), Total: ₹{recent_order.total_amount}")
        elif current_user.role == "SELLER" and current_user.seller_profile:
            pending_orders = db.query(Order).filter(
                Order.seller_id == current_user.seller_profile.id,
                Order.status.in_(["ORDER_PLACED", "CONFIRMED", "ACCEPTED_BY_SELLER", "PREPARING"])
            ).count()
            context_lines.append(f"SELLER FARM STATS: Pending Orders requiring action: {pending_orders}")
    else:
        context_lines.append("AUTHENTICATED USER: Guest / Visitor (Not logged in yet)")

    # 4. Logistics & Policies
    context_lines.append(
        "PLATFORM LOGISTICS & POLICIES:\n"
        "• Delivery Slots: Morning (09:00 AM - 12:00 PM) and Afternoon (03:00 PM - 06:00 PM).\n"
        "Delivery Fee: Calculated for the selected farm and address at checkout.\n"
        "• Payment: UPI (GPay/PhonePe), Credit/Debit Cards, Net Banking, and Cash on Delivery (COD).\n"
        "• Quality Guarantee: Computer vision defect assessment + 100% money-back freshness guarantee within 24 hours of delivery.\n"
        "• Direct Farmer Selling: Zero commission/middlemen; farmers receive direct bank settlements."
    )

    return "\n\n".join(context_lines)


def _try_gemini_generation(query: str, current_user: Optional[User], db: Session, language: str = "en", history: Optional[List[Dict[str, str]]] = None) -> Optional[Dict[str, Any]]:
    """Attempts to generate response using Google Gemini Generative AI if an API key is configured."""
    api_key = settings.GEMINI_API_KEY or os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    if not api_key or len(api_key.strip()) < 10:
        return None

    try:
        import google.generativeai as genai
        genai.configure(api_key=api_key.strip())

        rag_context = _build_rag_context(current_user, db, query)
        model_name = settings.GEMINI_MODEL or "gemini-1.5-flash"
        model = genai.GenerativeModel(model_name)

        system_instruction = (
            "You are the Farm2Home Assistant, a practical agriculture and marketplace guide for India.\n\n"
            "You help shoppers and farmers with live marketplace information and practical crop guidance.\n\n"
            "INSTRUCTIONS:\n"
            "1. Answer directly, then give one useful next step. For crop issues, ask for the crop, district, growth stage and symptoms as needed. Do not claim a diagnosis from text alone or recommend pesticides without enough context; refer severe or spreading damage to a local agricultural extension service.\n"
            "2. Ground your answers in the live marketplace context provided below whenever relevant (e.g. mention specific items, prices, "
            "or farmers currently available).\n"
            "3. Use concise Markdown when it improves readability and reply in the requested language. Be transparent when uncertain.\n"
            "4. For crop issues, give observation-first, low-risk steps; do not recommend chemical use without reliable crop and location context.\n"
            "5. Ask at most two focused follow-up questions when more detail would change the advice.\n"
            "6. At the end of your response, on a new line, you may optionally suggest 2-3 short follow-up questions in the format:\n"
            "SUGGESTIONS: [Question 1] | [Question 2] | [Question 3]\n\n"
            f"LIVE MARKETPLACE CONTEXT:\n{rag_context}\n"
        )
        if language == "te":
            system_instruction += "\nRespond in natural Telugu using Telugu script. Keep product names, quantities and prices accurate."

        recent_messages = history[-8:] if history else []
        conversation = "\n".join(
            f"{message.get('role', 'user')}: {message.get('content', '')[:500]}"
            for message in recent_messages
            if message.get("role") in ("user", "assistant")
        )
        prompt = f"{system_instruction}\n\nRECENT CONVERSATION:\n{conversation}\n\nUSER QUERY: {query}\n\nASSISTANT RESPONSE:"
        response = model.generate_content(prompt)
        text = response.text if response else ""

        if text:
            # Parse out suggestions if generated
            suggested_actions = ["Browse Fresh Catalog", "Find Local Farmers", "Check Mandi Prices"]
            action_url = "/products"

            if "SUGGESTIONS:" in text:
                parts = text.split("SUGGESTIONS:")
                main_reply = parts[0].strip()
                sugg_str = parts[1].strip()
                parsed_suggs = [s.strip(" []") for s in sugg_str.split("|") if s.strip(" []")]
                if parsed_suggs:
                    suggested_actions = parsed_suggs[:4]
                text = main_reply

            # Deduce best action URL based on content
            lower_text = text.lower()
            if "cart" in lower_text or "checkout" in lower_text:
                action_url = "/cart"
            elif "seller-register" in lower_text or "register as a farmer" in lower_text:
                action_url = "/seller-register"
            elif "farmer" in lower_text and "/farmers" in lower_text:
                action_url = "/farmers"
            elif "/how-it-works" in lower_text or "how it works" in lower_text:
                action_url = "/how-it-works"

            return {
                "reply": text,
                "suggested_actions": suggested_actions,
                "action_url": action_url
            }
    except Exception as e:
        logger.warning(f"Gemini generation call failed or timed out: {e}. Falling back to semantic engine.")
        return None

    return None


# =============================================================================
# MAIN ENTRYPOINT
# =============================================================================

def process_assistant_query(
    query: str,
    current_user: Optional[User],
    db: Session,
    language: str = "en",
    history: Optional[List[Dict[str, str]]] = None,
) -> Dict[str, Any]:
    """Try Gemini first, then answer using live catalog and order data."""
    cleaned = (query or "").strip()
    if not cleaned:
        return {
            "reply": "Hi! What would you like help with?",
            "suggested_actions": ["Browse produce", "Track an order", "Ask a crop question"],
            "action_url": "/products",
        }
    if cleaned.casefold() in {"ask about delivery", "delivery options", "check delivery"}:
        return generate_contextual_response(cleaned, current_user, db, language, history)
    generated = _try_gemini_generation(cleaned, current_user, db, language, history)
    if generated:
        return generated
    return generate_contextual_response(cleaned, current_user, db, language, history)
