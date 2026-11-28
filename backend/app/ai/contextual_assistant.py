import re
from typing import Any, Dict, List, Optional

from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.database.models import Category, Order, Product, SellerProfile, User


def generate_contextual_response(
    query: str,
    current_user: Optional[User],
    db: Session,
    language: str = "en",
    history: Optional[List[Dict[str, str]]] = None,
) -> Dict[str, Any]:
    raw = (query or "").strip()
    q = raw.lower()
    telugu = language == "te" or re.search(r"[\u0c00-\u0c7f]", raw) is not None
    role = (current_user.role or "").upper() if current_user else "GUEST"

    def answer(reply: str, actions: List[str], url: str) -> Dict[str, Any]:
        return {"reply": reply, "suggested_actions": actions, "action_url": url}

    if not raw:
        return answer("Hi! What would you like help with?", ["Browse produce", "Track an order"], "/products")

    searchable = raw
    if history and (len(raw.split()) <= 5 or any(word in q for word in ("its", "it", "that", "this", "price", "more"))):
        searchable += " " + " ".join(
            item.get("content", "") for item in history[-6:]
            if item.get("role") == "user" and isinstance(item.get("content"), str)
        )
    lowered = searchable.lower()
    terms = [
        term for term in re.findall(r"[a-z0-9]+", lowered)
        if len(term) > 2 and term not in {
            "the", "what", "where", "when", "how", "much", "many", "and", "for", "with",
            "you", "are", "can", "could", "would", "tell", "about", "please", "show", "find",
            "price", "cost", "cheap", "under", "below", "available", "stock", "order", "status",
            "farm", "farmer", "farmers", "product", "this", "that", "its", "have", "from",
        }
    ]
    products = db.query(Product).filter(
        Product.is_available == True, Product.is_approved == True, Product.stock_quantity > 0
    ).all()
    aliases = {
        "bhindi": ("okra", "lady finger"), "baingan": ("brinjal", "eggplant"),
        "sorakaya": ("bottle gourd",), "beerakaya": ("ridge gourd",),
        "mosambi": ("sweet lime",), "battai": ("sweet lime",), "sitaphal": ("custard apple",),
        "palak": ("spinach",), "mirchi": ("chilli", "chillies"),
        "korra": ("millet",), "pappu": ("dal", "lentil"),
    }

    telugu_aliases = {
        "\u0c1f\u0c2e\u0c4b\u0c1f\u0c3e": ("tomato",),
        "\u0c2c\u0c46\u0c02\u0c21\u0c15\u0c3e\u0c2f": ("okra",),
        "\u0c35\u0c02\u0c15\u0c3e\u0c2f": ("brinjal", "eggplant"),
        "\u0c38\u0c4a\u0c30\u0c15\u0c3e\u0c2f": ("bottle gourd",),
        "\u0c2c\u0c40\u0c30\u0c15\u0c3e\u0c2f": ("ridge gourd",),
        "\u0c2a\u0c3e\u0c32\u0c15\u0c42\u0c30": ("spinach",),
        "\u0c2e\u0c3e\u0c2e\u0c3f\u0c21\u0c3f": ("mango",),
        "\u0c2c\u0c3f\u0c2f\u0c4d\u0c2f\u0c02": ("rice",),
        "\u0c2a\u0c2a\u0c4d\u0c2a\u0c41": ("dal", "lentil"),
        "\u0c2e\u0c3f\u0c30\u0c4d\u0c1a\u0c3f": ("chilli", "chillies"),
        "\u0c27\u0c30": ("price",),
    }
    def score(product: Product) -> int:
        name = (product.name or "").lower()
        hits = sum(1 for word in set(terms) if word in name)
        hits += sum(3 for local, english in aliases.items() if local in lowered and any(item in name for item in english))
        hits += sum(3 for local, english in telugu_aliases.items() if local in lowered and any(item in name for item in english))
        return hits

    matches = sorted((p for p in products if score(p)), key=score, reverse=True)
    product = matches[0] if matches else None

    if q.strip("!?. ,") in {"hi", "hello", "hey", "namaste", "good morning"}:
        if telugu:
            return answer("\u0c28\u0c2e\u0c38\u0c4d\u0c15\u0c3e\u0c30\u0c02! \u0c2e\u0c40\u0c15\u0c41 \u0c0f\u0c2e\u0c3f \u0c15\u0c3e\u0c35\u0c3e\u0c32\u0c3f? \u0c27\u0c30\u0c32\u0c41, \u0c06\u0c30\u0c4d\u0c21\u0c30\u0c4d \u0c38\u0c4d\u0c25\u0c3f\u0c24\u0c3f, \u0c35\u0c02\u0c1f\u0c15\u0c3e\u0c32\u0c41 \u0c32\u0c47\u0c26\u0c3e \u0c2a\u0c02\u0c1f \u0c2a\u0c46\u0c02\u0c2a\u0c15\u0c02 \u0c17\u0c41\u0c30\u0c3f\u0c02\u0c1a\u0c3f \u0c05\u0c21\u0c17\u0c02\u0c21\u0c3f.", ["\u0c24\u0c3e\u0c1c\u0c3e \u0c27\u0c30\u0c32\u0c41"], "/products")
        name = current_user.full_name.split()[0] if current_user and current_user.full_name else "there"
        return answer(f"Hi {name}! I can check live produce and prices, find your order, suggest a recipe, or help think through a crop question. What are you working on?", ["Check produce", "Track an order", "Ask about a crop"], "/products")

    wallet_intent = any(word in q for word in ("wallet", "earnings", "earned", "pending payment", "payout", "transaction history")) or (telugu and any(term in q for term in ("\u0c06\u0c26\u0c3e\u0c2f\u0c02", "\u0c21\u0c2c\u0c4d\u0c2c\u0c41", "\u0c35\u0c3e\u0c32\u0c46\u0c1f\u0c4d")))
    if wallet_intent:
        if current_user and role == "SELLER" and current_user.seller_profile:
            wallet_orders = db.query(Order).filter(
                Order.seller_id == current_user.seller_profile.id
            ).order_by(desc(Order.created_at)).all()
            closed_statuses = {"DELIVERED", "CANCELLED", "REJECTED_BY_SELLER", "REFUNDED"}
            earned = sum(float(item.subtotal or 0) for item in wallet_orders if item.status == "DELIVERED")
            pending = sum(float(item.subtotal or 0) for item in wallet_orders if item.status not in closed_statuses)
            reply = f"Your wallet ledger shows **Rs.{earned:.2f} earned** from delivered orders and **Rs.{pending:.2f} pending** on open orders. This is an order-value ledger; bank payouts are not released from the app yet."
            if telugu:
                reply = f"\u0c2e\u0c40 \u0c35\u0c3e\u0c32\u0c46\u0c1f\u0c4d \u0c32\u0c46\u0c21\u0c4d\u0c1c\u0c30\u0c4d\u200c\u0c32\u0c4b **Rs.{earned:.2f} \u0c38\u0c02\u0c2a\u0c3e\u0c26\u0c3f\u0c02\u0c1a\u0c3e\u0c30\u0c41**, **Rs.{pending:.2f} \u0c2a\u0c46\u0c02\u0c21\u0c3f\u0c02\u0c17\u0c4d** \u0c09\u0c28\u0c4d\u0c28\u0c3e\u0c2f\u0c3f. \u0c07\u0c26\u0c3f \u0c06\u0c30\u0c4d\u0c21\u0c30\u0c4d \u0c35\u0c3f\u0c32\u0c41\u0c35 \u0c32\u0c46\u0c21\u0c4d\u0c1c\u0c30\u0c4d; \u0c2c\u0c4d\u0c2f\u0c3e\u0c02\u0c15\u0c4d \u0c2a\u0c47\u0c2e\u0c46\u0c02\u0c1f\u0c4d \u0c07\u0c28\u0c4d\u0c15\u0c3e \u0c2f\u0c3e\u0c2a\u0c4d\u200c\u0c32\u0c4b \u0c30\u0c3f\u0c32\u0c40\u0c38\u0c4d \u0c05\u0c35\u0c4d\u0c35\u0c26\u0c41."
            return answer(reply, ["Open wallet"], "/seller/dashboard")
        return answer("\u0c30\u0c48\u0c24\u0c41 \u0c35\u0c3e\u0c32\u0c46\u0c1f\u0c4d \u0c35\u0c3f\u0c35\u0c30\u0c3e\u0c32\u0c15\u0c41 \u0c05\u0c28\u0c41\u0c2e\u0c24\u0c3f \u0c2a\u0c4a\u0c02\u0c26\u0c3f\u0c28 \u0c30\u0c48\u0c24\u0c41 \u0c05\u0c15\u0c4c\u0c02\u0c1f\u0c4d\u200c\u0c24\u0c4b \u0c32\u0c3e\u0c17\u0c3f\u0c28\u0c4d \u0c05\u0c35\u0c4d\u0c35\u0c02\u0c21\u0c3f." if telugu else "Wallet details are available after signing in with an approved farmer account.", ["Log in", "Find farmers"], "/login")
    if any(word in q for word in ("my order", "order status", "track my", "track order", "delivery progress", "where is my order")) or (telugu and ("\u0c06\u0c30\u0c4d\u0c21\u0c30\u0c4d" in q or "\u0c38\u0c4d\u0c25\u0c3f\u0c24\u0c3f" in q)):
        if current_user and role == "CONSUMER":
            order = db.query(Order).filter(Order.consumer_id == current_user.id).order_by(desc(Order.created_at)).first()
            if order:
                status = (order.status or "PROCESSING").replace("_", " ").title()
                date = order.scheduled_delivery_date or "not scheduled"
                if telugu:
                    reply = f"\u0c2e\u0c40 \u0c07\u0c1f\u0c40\u0c35\u0c32\u0c3f \u0c06\u0c30\u0c4d\u0c21\u0c30\u0c4d **#{order.order_number}** \u0c38\u0c4d\u0c25\u0c3f\u0c24\u0c3f **{status}**. \u0c21\u0c46\u0c32\u0c3f\u0c35\u0c30\u0c40 \u0c24\u0c47\u0c26\u0c40: **{date}**. \u0c2e\u0c30\u0c3f\u0c28\u0c4d\u0c28\u0c3f \u0c35\u0c3f\u0c35\u0c30\u0c3e\u0c32\u0c15\u0c41 \u0c32\u0c48\u0c35\u0c4d \u0c1f\u0c4d\u0c30\u0c3e\u0c15\u0c3f\u0c02\u0c17\u0c4d \u0c1a\u0c42\u0c21\u0c02\u0c21\u0c3f."
                else:
                    reply = f"Your latest order **#{order.order_number}** is **{status}**. The scheduled delivery date is **{date}**. Open the order page for its live delivery timeline."
                return answer(reply, ["Open order tracking"], f"/consumer/orders/{order.id}")
            return answer("I couldn't find an order on your account yet. Once you place one, I can show its farm confirmation and delivery progress.", ["Browse produce"], "/products")
        if current_user and role == "SELLER" and current_user.seller_profile:
            farm_order = db.query(Order).filter(
                Order.seller_id == current_user.seller_profile.id
            ).order_by(desc(Order.created_at)).first()
            if farm_order:
                farm_status = (farm_order.status or "PROCESSING").replace("_", " ").title()
                farm_reply = f"Your latest farm order **#{farm_order.order_number}** is **{farm_status}**. Open seller orders to review or update it."
                if telugu:
                    farm_reply = f"\u0c2e\u0c40 \u0c2b\u0c3e\u0c30\u0c4d\u0c2e\u0c4d \u0c07\u0c1f\u0c40\u0c35\u0c32\u0c3f \u0c06\u0c30\u0c4d\u0c21\u0c30\u0c4d **#{farm_order.order_number}** \u0c38\u0c4d\u0c25\u0c3f\u0c24\u0c3f **{farm_status}**."
                return answer(farm_reply, ["Open farm orders"], "/seller/orders")
            return answer("There are no farm orders to track yet. I'll show the latest status here once a customer places one.", ["Open farm orders"], "/seller/orders")
        return answer("\u0c06\u0c30\u0c4d\u0c21\u0c30\u0c4d \u0c38\u0c4d\u0c25\u0c3f\u0c24\u0c3f \u0c1a\u0c42\u0c21\u0c21\u0c3e\u0c28\u0c3f\u0c15\u0c3f \u0c2e\u0c4a\u0c26\u0c1f \u0c32\u0c3e\u0c17\u0c3f\u0c28\u0c4d \u0c05\u0c35\u0c4d\u0c35\u0c02\u0c21\u0c3f." if telugu else "Sign in with the account used at checkout and ask me to track your order again.", ["Log in"], "/login")

    if any(word in q for word in ("store", "storage", "keep fresh", "shelf life", "stay fresh")) or (telugu and "\u0c28\u0c3f\u0c32\u0c35" in q):
        if product and any(word in product.name.lower() for word in ("spinach", "palak", "greens")):
            tip = f"For {product.name}, keep the leaves dry, wrap them loosely in a clean towel, and refrigerate in a breathable container. Wash just before use."
        elif product and "ginger" in product.name.lower():
            tip = "Keep ginger dry in a cool place for short-term use, or refrigerate it in a breathable bag. Freeze peeled or grated portions for longer storage; discard any soft or moldy pieces."
        elif product and any(word in product.name.lower() for word in ("mosambi", "sweet lime")):
            tip = "Keep whole sweet limes in a cool, dry place for short-term use, or refrigerate them to slow drying. Refrigerate cut fruit in a covered container and use it promptly."
        elif product:
            tip = f"For {product.name}, keep it cool and dry and avoid sealing damp produce. Storage time depends on ripeness and room temperature; refrigerate after cutting."
        else:
            tip = "Keep produce dry before storing it, separate ripe fruit from delicate greens, and refrigerate cut produce in a covered container. Tell me which item you want to store for more specific steps."
        if telugu:
            tip = f"\u0c28\u0c3f\u0c32\u0c35 \u0c38\u0c42\u0c1a\u0c28: **{product.name if product else 'produce'}**\n\n{tip}"
        return answer(tip, ["Browse fresh produce", "Ask about another item"], "/products")
    if any(word in q for word in ("recipe", "cook", "cooking", "dish", "curry", "meal", "breakfast", "lunch", "dinner")) or (telugu and ("\u0c35\u0c02\u0c1f" in q or "\u0c30\u0c46\u0c38\u0c3f\u0c2a\u0c40" in q or "\u0c15\u0c42\u0c30" in q)):
        produce = product.name if product else "seasonal vegetables"
        if product and any(word in product.name.lower() for word in ("tomato", "spinach", "okra", "brinjal", "capsicum", "chilli", "gourd")):
            tip = f"For a quick {produce} curry, chop and cook it with onion, tomato, turmeric and salt. Finish with a cumin and mustard seed tempering; adjust the spices to taste."
        elif product:
            tip = f"Try {produce} in a simple home-style dish. Pair it with fresh vegetables, cook until tender, and season with ginger and cumin."
        else:
            tip = "For a quick seasonal stir-fry, cook chopped vegetables with a little oil, cumin, garlic and salt, stopping while they still have some bite."
        if telugu:
            tip = f"\u0c35\u0c02\u0c1f\u0c15\u0c3e\u0c32 \u0c38\u0c42\u0c1a\u0c28: **{produce}**\n\n{tip}"
        return answer(tip, ["See fresh ingredients", "Ask for another recipe"], "/products")

    if any(word in q for word in ("grow", "plant", "farming", "cultivat", "soil", "fertiliz", "pest", "insect", "disease", "irrigation", "water", "seed", "crop", "spray", "leaves")) or (telugu and any(term in q for term in ("\u0c2a\u0c02\u0c1f", "\u0c2e\u0c3e\u0c1f\u0c3f", "\u0c28\u0c40\u0c30\u0c41", "\u0c2a\u0c41\u0c30\u0c41\u0c17\u0c41"))):
        crop = product.name if product else "your crop"
        if any(word in q for word in ("pest", "insect", "disease", "spray", "leaves")):
            tip = f"For possible pest or disease damage on {crop}, inspect 5-10 affected plants and a few unaffected ones. Check leaf undersides and stems; note whether symptoms are spreading, the growth stage, recent rain or irrigation, and any insects. Avoid spraying until the cause is clearer. Share your district and a whole-plant plus close-up photo for more tailored next steps."
        elif any(word in q for word in ("water", "irrigation", "wilting")):
            tip = f"For {crop}, check the soil below the surface before watering. Water near the roots and adjust for soil type, recent rain and plant stage. What crop, soil and weather are you working with?"
        elif any(word in q for word in ("soil", "fertiliz", "compost", "manure")):
            tip = f"For {crop}, mature compost and keeping soil covered can support soil structure. Which crop are you growing, and is it in a pot or a field?"
        else:
            tip = f"I can help plan {crop}, but the best steps depend on your district, season, soil and crop stage. Tell me what you are growing and what you are seeing."
        if telugu:
            tip = f"\u0c2a\u0c02\u0c1f \u0c2a\u0c46\u0c02\u0c2a\u0c15\u0c02\u0c32\u0c4b \u0c38\u0c30\u0c3f\u0c2f\u0c48\u0c28 \u0c38\u0c32\u0c39\u0c3e \u0c07\u0c35\u0c4d\u0c35\u0c21\u0c3e\u0c28\u0c3f\u0c15\u0c3f \u0c2e\u0c40 \u0c1c\u0c3f\u0c32\u0c4d\u0c32\u0c3e, \u0c2e\u0c3e\u0c1f\u0c3f \u0c30\u0c15\u0c02 \u0c2e\u0c30\u0c3f\u0c2f\u0c41 \u0c2a\u0c02\u0c1f \u0c26\u0c36 \u0c24\u0c46\u0c32\u0c3f\u0c2f\u0c3e\u0c32\u0c3f. **{crop}** \u0c0f \u0c26\u0c36\u0c32\u0c4b \u0c09\u0c02\u0c26\u0c4b, \u0c0f \u0c38\u0c2e\u0c38\u0c4d\u0c2f \u0c15\u0c28\u0c3f\u0c2a\u0c3f\u0c38\u0c4d\u0c24\u0c41\u0c02\u0c26\u0c4b \u0c1a\u0c46\u0c2a\u0c4d\u0c24\u0c3e\u0c30\u0c3e?"
        return answer(tip, ["Ask about soil", "Ask about watering"], "/farmers")

    if any(word in q for word in ("compare", "cheaper", "cheapest", "lowest", "best price")):
        candidates = matches
        if product and product.category_id:
            same_category = [item for item in products if item.category_id == product.category_id]
            if len(same_category) > 1:
                candidates = same_category
        candidates = sorted(candidates or products, key=lambda item: float(item.price_per_unit))[:4]
        if candidates:
            lines = [f"- **{item.name}**: Rs.{item.price_per_unit:g}/{item.unit} (Grade {item.quality_grade or 'A'})" for item in candidates]
            heading = "\u0c27\u0c30\u0c32 \u0c2a\u0c4b\u0c32\u0c3f\u0c15:" if telugu else "Here are matching options, sorted by price:"
            return answer(heading + "\n" + "\n".join(lines), ["Open produce catalog"], "/products")

    if q.strip("!?. ,") in {"ask about delivery", "delivery options", "check delivery"}:
        if product:
            farm_name = product.seller.farm_name if product.seller else "the selected farm"
            if telugu:
                reply = f"**{product.name}** \u0c15\u0c4b\u0c38\u0c02 \u0c21\u0c46\u0c32\u0c3f\u0c35\u0c30\u0c40 \u0c2b\u0c40\u0c1c\u0c41, \u0c38\u0c2e\u0c2f\u0c3e\u0c32\u0c41 \u0c2e\u0c40 \u0c1a\u0c3f\u0c30\u0c41\u0c28\u0c3e\u0c2e\u0c3e, \u0c30\u0c48\u0c24\u0c41 \u0c38\u0c47\u0c35\u0c3e \u0c2a\u0c30\u0c3f\u0c27\u0c3f\u0c2a\u0c48 \u0c06\u0c27\u0c3e\u0c30\u0c2a\u0c21\u0c24\u0c3e\u0c2f\u0c3f. \u0c16\u0c1a\u0c4d\u0c1a\u0c3f\u0c24\u0c2e\u0c48\u0c28 \u0c35\u0c3f\u0c35\u0c30\u0c3e\u0c32 \u0c15\u0c4b\u0c38\u0c02 \u0c1a\u0c46\u0c15\u0c4c\u0c1f\u0c4d\u200c\u0c32\u0c4b \u0c1a\u0c3f\u0c30\u0c41\u0c28\u0c3e\u0c2e\u0c3e\u0c28\u0c3f \u0c0e\u0c02\u0c2a\u0c3f\u0c15 \u0c1a\u0c47\u0c2f\u0c02\u0c21\u0c3f."
            else:
                reply = f"Delivery for **{product.name}** from **{farm_name}** depends on your address and the farm's service area. Add it to your basket and choose an address at checkout to see the exact fee and available time slots."
            return answer(reply, ["View product", "Open basket"], f"/products/{product.id}")
        reply = "Delivery fees and time slots depend on the selected farm and delivery address. Choose an address at checkout to see current options."
        return answer(reply, ["Browse produce", "Open basket"], "/cart")

    price_intent = any(word in q for word in ("price", "cost", "how much", "rate", "under", "cheap", "affordable")) or (telugu and "\u0c27\u0c30" in q)
    if product:
        farm = product.seller.farm_name if product.seller else "local farm"
        location = product.seller.district if product.seller and product.seller.district else ""
        available = f"{product.stock_quantity:g} {product.unit}"
        if telugu:
            reply = f"**{product.name}** \u0c05\u0c02\u0c26\u0c41\u0c2c\u0c3e\u0c1f\u0c41\u0c32\u0c4b \u0c09\u0c02\u0c26\u0c3f: Rs.{product.price_per_unit:g}/{product.unit}. \u0c28\u0c3f\u0c32\u0c4d\u0c35: {available}. \u0c30\u0c48\u0c24\u0c41: {farm} {location}."
        elif price_intent:
            reply = f"**{product.name}** is listed at **Rs.{product.price_per_unit:g} per {product.unit}**, with {available} in stock from **{farm}{', ' + location if location else ''}**. Want to compare farms or check delivery?"
        else:
            reply = f"**{product.name}** is available at Rs.{product.price_per_unit:g}/{product.unit} ({available} in stock) from {farm}. What else would you like to know: price comparison, delivery, or a recipe?"
        return answer(reply, ["View product", "Compare prices", "Ask about delivery"], f"/products/{product.id}")

    category_names = {
        "vegetable": "Vegetables", "veggie": "Vegetables", "fruit": "Fruits",
        "grain": "Grains & Cereals", "rice": "Grains & Cereals", "pulse": "Pulses",
        "dal": "Pulses", "spice": "Spices & Herbs", "dairy": "Dairy & Farm Fresh",
    }
    requested_category = next((category for term, category in category_names.items() if term in q), None)
    if telugu and not requested_category:
        if "\u0c15\u0c42\u0c30\u0c17\u0c3e\u0c2f\u0c32\u0c41" in q: requested_category = "Vegetables"
        elif "\u0c2a\u0c02\u0c21\u0c4d\u0c32\u0c41" in q: requested_category = "Fruits"
        elif "\u0c27\u0c3e\u0c28\u0c4d\u0c2f\u0c3e\u0c32\u0c41" in q: requested_category = "Grains & Cereals"

    if requested_category:
        category = db.query(Category).filter(Category.name.ilike("%" + requested_category + "%")).first()
        category_products = [item for item in products if category and item.category_id == category.id]
        if category_products:
            max_match = re.search(r"(?:under|below|less than)\s*(\d+(?:\.\d+)?)", q)
            if max_match:
                ceiling = float(max_match.group(1))
                category_products = [item for item in category_products if float(item.price_per_unit) <= ceiling]
            category_products.sort(key=lambda item: float(item.price_per_unit))
            lines = [f"- {item.name}: Rs.{item.price_per_unit:g}/{item.unit}" for item in category_products[:5]]
            intro = "\u0c05\u0c02\u0c26\u0c41\u0c2c\u0c3e\u0c1f\u0c41\u0c32\u0c4b \u0c09\u0c28\u0c4d\u0c28 \u0c35\u0c3f\u0c35\u0c30\u0c3e\u0c32\u0c41:" if telugu else f"Here are {requested_category.lower()} currently in stock:"
            return answer(intro + "\n" + "\n".join(lines), ["Browse all produce"], "/products")

    if any(word in q for word in ("delivery fee", "delivery charge", "shipping", "delivery cost", "delivery time", "delivery slot", "deliver")) or (telugu and "\u0c21\u0c46\u0c32\u0c3f\u0c35\u0c30\u0c40" in q):
        reply = "\u0c21\u0c46\u0c32\u0c3f\u0c35\u0c30\u0c40 \u0c1a\u0c3e\u0c30\u0c4d\u0c1c\u0c40 \u0c2b\u0c3e\u0c30\u0c4d\u0c2e\u0c4d \u0c28\u0c41\u0c02\u0c21\u0c3f \u0c2e\u0c40 \u0c05\u0c21\u0c4d\u0c30\u0c46\u0c38\u0c4d\u200c\u0c15\u0c3f \u0c26\u0c42\u0c30\u0c02 \u0c2e\u0c40\u0c26 \u0c06\u0c27\u0c3e\u0c30\u0c2a\u0c21\u0c3f \u0c15\u0c4d\u0c2f\u0c3e\u0c1f\u0c32\u0c3e\u0c17\u0c4d\u200c\u0c32\u0c4b \u0c1a\u0c42\u0c2a\u0c3f\u0c38\u0c4d\u0c24\u0c3e\u0c2e\u0c41." if telugu else "Delivery charges and time slots depend on the selected farm and address. Select an address at checkout to see the current fee and eligible windows."
        return answer(reply, ["Open basket"], "/cart")

    if any(word in q for word in ("farmer", "farmers", "grower", "nearby", "near me", "who grows")) or (telugu and "\u0c30\u0c48\u0c24\u0c41" in q):
        farmers = db.query(SellerProfile).filter(SellerProfile.status == "APPROVED").limit(5).all()
        if farmers:
            lines = [f"- **{farmer.farm_name}**: {farmer.village_town or farmer.district}, {farmer.state}; crops: {farmer.main_crops or 'seasonal produce'}" for farmer in farmers]
            heading = "\u0c05\u0c28\u0c41\u0c2e\u0c24\u0c3f \u0c2a\u0c4a\u0c02\u0c26\u0c3f\u0c28 \u0c30\u0c48\u0c24\u0c32\u0c41:" if telugu else "Here are some approved farmers on the marketplace:"
            return answer(heading + "\n" + "\n".join(lines), ["Explore farmer profiles"], "/farmers")

    if telugu:
        reply = f"\u0c2e\u0c40\u0c30\u0c41 \u0c05\u0c21\u0c3f\u0c17\u0c3f\u0c28 **\u201c{raw}\u201d** \u0c17\u0c41\u0c30\u0c3f\u0c02\u0c1a\u0c3f \u0c28\u0c47\u0c28\u0c41 \u0c38\u0c39\u0c3e\u0c2f\u0c2a\u0c21\u0c17\u0c32\u0c28\u0c41. \u0c27\u0c30\u0c32\u0c41, \u0c06\u0c30\u0c4d\u0c21\u0c30\u0c4d \u0c38\u0c4d\u0c25\u0c3f\u0c24\u0c3f, \u0c35\u0c02\u0c1f\u0c15\u0c3e\u0c32\u0c41 \u0c32\u0c47\u0c26\u0c3e \u0c2a\u0c02\u0c1f \u0c2a\u0c46\u0c02\u0c2a\u0c15\u0c02 \u0c17\u0c41\u0c30\u0c3f\u0c02\u0c1a\u0c3f \u0c05\u0c21\u0c17\u0c02\u0c21\u0c3f. \u0c2e\u0c40\u0c30\u0c41 \u0c0f \u0c35\u0c3f\u0c37\u0c2f\u0c02 \u0c17\u0c41\u0c30\u0c3f\u0c02\u0c1a\u0c3f \u0c05\u0c21\u0c41\u0c17\u0c41\u0c24\u0c41\u0c28\u0c4d\u0c28\u0c3e\u0c30\u0c4b \u0c15\u0c4a\u0c02\u0c1a\u0c46\u0c02 \u0c35\u0c3f\u0c35\u0c30\u0c02\u0c17\u0c3e \u0c1a\u0c46\u0c2a\u0c4d\u0c24\u0c3e\u0c30\u0c3e?"
    else:
        reply = f"You're asking about **{raw}**. I don't have enough reliable detail to answer that precisely yet. I can use live Farm2Home data for product prices and stock, your order progress, delivery, recipes, or practical crop questions. Which part should we focus on?"
    return answer(reply, ["Check live produce", "Track an order", "Ask a crop question"], "/products")
