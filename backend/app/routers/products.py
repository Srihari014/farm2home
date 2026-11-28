import os
import uuid
import shutil
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, desc, asc
from typing import List, Optional
from datetime import datetime

from app.database.connection import get_db
from app.database.models import (
    Product, ProductImage, SellerProfile, Category,
    InventoryTransaction, ProductPriceHistory, Review, Notification, Order, OrderItem
)
from app.schemas.product import (
    ProductCreate, ProductUpdate, ProductResponse, ProductStockUpdate
)
from app.core.config import settings
from app.core.dependencies import get_current_approved_seller, require_seller, get_current_user

router = APIRouter(prefix="/products", tags=["Produce & Catalog Management"])

CATALOG_IMAGE_OVERRIDES = {
    "young farm ginger": "https://opasbizz.in/api/uploads/ginger.jpg",
    "sweet lime (mosambi)": "https://dukaan.b-cdn.net/700x700/webp/281547/e817926d-3fe2-4c9c-b67a-85f21b40c93e.png",
    "high curcumin lakadong turmeric powder": "https://www.livingrootsusa.com/cdn/shop/files/Turmeric_Product_3.webp?v=1770350714&width=800",
}

def _catalog_image_override(product: Product) -> Optional[str]:
    name = " ".join((product.name or "").casefold().split())
    return CATALOG_IMAGE_OVERRIDES.get(name)

@router.get("/")
def browse_products(
    category_id: Optional[int] = Query(None),
    category_slug: Optional[str] = Query(None),
    seller_id: Optional[int] = Query(None),
    search: Optional[str] = Query(None),
    min_price: Optional[float] = Query(None),
    max_price: Optional[float] = Query(None),
    quality_grade: Optional[str] = Query(None),
    sort_by: Optional[str] = Query("newest"),  # newest, price_asc, price_desc, rating
    available_only: bool = Query(True),
    limit: int = Query(50, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    query = db.query(Product).join(SellerProfile).filter(
        Product.is_approved == True,
        SellerProfile.status == "APPROVED"
    )

    if available_only:
        query = query.filter(Product.is_available == True, Product.stock_quantity > 0)

    if category_id:
        query = query.filter(Product.category_id == category_id)
    elif category_slug:
        query = query.join(Category).filter(Category.slug == category_slug)

    if seller_id:
        query = query.filter(Product.seller_id == seller_id)

    if search:
        query = query.filter(
            (Product.name.ilike(f"%{search}%")) |
            (Product.description.ilike(f"%{search}%"))
        )

    if min_price is not None:
        query = query.filter(Product.price_per_unit >= min_price)
    if max_price is not None:
        query = query.filter(Product.price_per_unit <= max_price)

    if quality_grade:
        query = query.filter(Product.quality_grade == quality_grade)

    # Sorting
    if sort_by == "price_asc":
        query = query.order_by(asc(Product.price_per_unit))
    elif sort_by == "price_desc":
        query = query.order_by(desc(Product.price_per_unit))
    else:
        query = query.order_by(desc(Product.created_at))

    total = query.count()
    products = query.offset(offset).limit(limit).all()

    items = []
    for p in products:
        # Get seller review average
        avg_rating = db.query(func.avg(Review.overall_rating)).filter(
            Review.seller_id == p.seller_id,
            Review.is_hidden_by_admin == False
        ).scalar() or 5.0

        primary_image = None
        images = []
        for img in p.images:
            images.append({"id": img.id, "image_url": img.image_url, "is_primary": img.is_primary})
            if img.is_primary:
                primary_image = img.image_url
        if not primary_image and images:
            primary_image = images[0]["image_url"]
        image_override = _catalog_image_override(p)
        if image_override:
            primary_image = image_override
            for image in images:
                image["image_url"] = image_override

        items.append({
            "id": p.id,
            "name": p.name,
            "category_id": p.category_id,
            "category_name": p.category.name if p.category else "",
            "description": p.description,
            "unit": p.unit,
            "price_per_unit": p.price_per_unit,
            "min_order_quantity": p.min_order_quantity,
            "stock_quantity": p.stock_quantity,
            "harvest_date": str(p.harvest_date) if p.harvest_date else None,
            "shelf_life_days": p.shelf_life_days,
            "quality_grade": p.quality_grade,
            "is_available": p.is_available,
            "seller_id": p.seller_id,
            "seller_farm_name": p.seller.farm_name if p.seller else "",
            "seller_district": p.seller.district if p.seller else "",
            "seller_latitude": p.seller.latitude if p.seller else None,
            "seller_longitude": p.seller.longitude if p.seller else None,
            "seller_delivery_radius_km": p.seller.delivery_radius_km if p.seller else 25.0,
            "seller_rating": round(float(avg_rating), 1),
            "primary_image": primary_image or "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400",
            "images": images,
            "created_at": p.created_at
        })

    return {
        "total": total,
        "items": items,
        "limit": limit,
        "offset": offset
    }

@router.get("/{id}")
def get_product_details(id: int, db: Session = Depends(get_db)):
    p = db.query(Product).filter(Product.id == id).first()
    if not p:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    avg_rating = db.query(func.avg(Review.overall_rating)).filter(
        Review.seller_id == p.seller_id,
        Review.is_hidden_by_admin == False
    ).scalar() or 5.0

    review_count = db.query(func.count(Review.id)).filter(
        Review.seller_id == p.seller_id,
        Review.is_hidden_by_admin == False
    ).scalar() or 0

    images = [{"id": img.id, "image_url": img.image_url, "is_primary": img.is_primary} for img in p.images]
    primary_image = next((img.image_url for img in p.images if img.is_primary), images[0]['image_url'] if images else None)
    image_override = _catalog_image_override(p)
    if image_override:
        primary_image = image_override
        for image in images:
            image["image_url"] = image_override

    # Seller delivery slots
    slots = []
    if p.seller:
        for slot in p.seller.delivery_slots:
            if slot.is_active:
                slots.append({
                    "id": slot.id,
                    "slot_label": slot.slot_label,
                    "start_time": slot.start_time,
                    "end_time": slot.end_time
                })

    return {
        "id": p.id,
        "name": p.name,
        "category_id": p.category_id,
        "category_name": p.category.name if p.category else "",
        "description": p.description,
        "unit": p.unit,
        "price_per_unit": p.price_per_unit,
        "min_order_quantity": p.min_order_quantity,
        "stock_quantity": p.stock_quantity,
        "harvest_date": str(p.harvest_date) if p.harvest_date else None,
        "shelf_life_days": p.shelf_life_days,
        "quality_grade": p.quality_grade,
        "is_available": p.is_available,
        "is_approved": p.is_approved,
        "images": images,
        "primary_image": primary_image,
        "seller": {
            "id": p.seller.id,
            "farm_name": p.seller.farm_name,
            "farm_address": p.seller.farm_address,
            "village_town": p.seller.village_town,
            "district": p.seller.district,
            "state": p.seller.state,
            "pin_code": p.seller.pin_code,
            "latitude": p.seller.latitude,
            "longitude": p.seller.longitude,
            "delivery_radius_km": p.seller.delivery_radius_km,
            "average_rating": round(float(avg_rating), 1),
            "review_count": review_count,
            "delivery_slots": slots
        },
        "created_at": p.created_at
    }

@router.post("/", status_code=status.HTTP_201_CREATED)
def create_product(
    data: ProductCreate,
    db: Session = Depends(get_db),
    seller: SellerProfile = Depends(get_current_approved_seller)
):
    # Verify category
    cat = db.query(Category).filter(Category.id == data.category_id).first()
    if not cat:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid agricultural category selected")

    product = Product(
        seller_id=seller.id,
        category_id=data.category_id,
        name=data.name,
        description=data.description,
        unit=data.unit,
        price_per_unit=data.price_per_unit,
        min_order_quantity=data.min_order_quantity,
        stock_quantity=data.stock_quantity,
        harvest_date=data.harvest_date,
        shelf_life_days=data.shelf_life_days,
        quality_grade=data.quality_grade,
        is_available=data.stock_quantity > 0,
        is_approved=True
    )
    db.add(product)
    db.commit()
    db.refresh(product)

    # Attach images
    if data.image_urls:
        for idx, url in enumerate(data.image_urls):
            img = ProductImage(
                product_id=product.id,
                image_url=url,
                is_primary=(idx == 0)
            )
            db.add(img)

    # Log initial inventory transaction
    inv = InventoryTransaction(
        product_id=product.id,
        transaction_type="INITIAL_STOCK",
        quantity=product.stock_quantity,
        balance_after=product.stock_quantity,
        note="Initial harvest listing created by farmer"
    )
    db.add(inv)

    # Price history record
    price_hist = ProductPriceHistory(
        product_id=product.id,
        old_price=product.price_per_unit,
        new_price=product.price_per_unit,
        changed_by_user_id=seller.user_id,
        reason="Initial listing price"
    )
    db.add(price_hist)

    db.commit()
    return {"message": "Product listing created successfully", "product_id": product.id}

@router.put("/{id}")
def update_product(
    id: int,
    data: ProductUpdate,
    db: Session = Depends(get_db),
    seller: SellerProfile = Depends(get_current_approved_seller)
):
    product = db.query(Product).filter(Product.id == id, Product.seller_id == seller.id).first()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found or not owned by you")

    update_dict = data.model_dump(exclude_unset=True)

    # Check price change for history logging.
    price_changed = "price_per_unit" in update_dict and update_dict["price_per_unit"] != product.price_per_unit
    old_price = product.price_per_unit
    if price_changed:
        hist = ProductPriceHistory(
            product_id=product.id,
            old_price=product.price_per_unit,
            new_price=update_dict["price_per_unit"],
            changed_by_user_id=seller.user_id,
            reason="Price revision by farmer"
        )
        db.add(hist)

    # Check images update
    if "image_urls" in update_dict:
        img_urls = update_dict.pop("image_urls")
        if img_urls is not None:
            db.query(ProductImage).filter(ProductImage.product_id == product.id).delete()
            for idx, url in enumerate(img_urls):
                db.add(ProductImage(product_id=product.id, image_url=url, is_primary=(idx == 0)))

    for k, v in update_dict.items():
        setattr(product, k, v)

    # Notify previous buyers when a product they ordered changes price.
    if price_changed:
        consumer_ids = db.query(Order.consumer_id).join(OrderItem, Order.id == OrderItem.order_id).filter(
            OrderItem.product_id == product.id
        ).distinct().all()
        for (consumer_id,) in consumer_ids:
            db.add(Notification(
                user_id=consumer_id,
                title="A harvest price changed",
                message=f"{product.name} changed from ₹{old_price:g} to ₹{product.price_per_unit:g} per {product.unit}.",
                notification_type="PRICE",
                link_url=f"/products/{product.id}"
            ))

    # Auto availability
    if product.stock_quantity <= 0:
        product.is_available = False

    db.commit()
    return {"message": "Product listing updated successfully", "product_id": product.id}

@router.post("/{id}/stock")
def update_product_stock(
    id: int,
    data: ProductStockUpdate,
    db: Session = Depends(get_db),
    seller: SellerProfile = Depends(get_current_approved_seller)
):
    product = db.query(Product).filter(Product.id == id, Product.seller_id == seller.id).with_for_update().first()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    new_stock = product.stock_quantity + data.quantity_change
    if new_stock < 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Stock cannot be negative")

    product.stock_quantity = new_stock
    product.is_available = new_stock > 0

    inv = InventoryTransaction(
        product_id=product.id,
        transaction_type="RESTOCK" if data.quantity_change > 0 else "MANUAL_ADJUSTMENT",
        quantity=data.quantity_change,
        balance_after=new_stock,
        note=data.reason
    )
    db.add(inv)
    if new_stock <= 15:
        low_stock_notice = db.query(Notification).filter(
            Notification.user_id == seller.user_id,
            Notification.title == "Stock running low",
            Notification.is_read == False,
            Notification.message.like(f"{product.name}%")
        ).first()
        if not low_stock_notice:
            db.add(Notification(
                user_id=seller.user_id,
                title="Stock running low",
                message=f"{product.name} has {new_stock:g} {product.unit} left. Plan your next harvest or update stock.",
                notification_type="STOCK",
                link_url="/seller/products"
            ))
    db.commit()

    return {
        "message": "Stock updated successfully",
        "product_id": product.id,
        "new_stock": product.stock_quantity,
        "is_available": product.is_available
    }

@router.delete("/{id}")
def delete_product(
    id: int,
    db: Session = Depends(get_db),
    seller: SellerProfile = Depends(get_current_approved_seller)
):
    product = db.query(Product).filter(Product.id == id, Product.seller_id == seller.id).first()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    db.delete(product)
    db.commit()
    return {"message": "Product listing deleted successfully"}

@router.post("/upload-image")
def upload_produce_image(file: UploadFile = File(...)):
    # Validate content type
    allowed_types = ["image/jpeg", "image/png", "image/webp", "image/jpg"]
    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image format. Allowed formats: JPG, PNG, WEBP."
        )

    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    ext = os.path.splitext(file.filename)[1] or ".jpg"
    filename = f"{uuid.uuid4().hex}{ext}"
    file_path = os.path.join(settings.UPLOAD_DIR, filename)

    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    # Return URL accessible by frontend
    image_url = f"/uploads/{filename}"
    return {"image_url": image_url, "filename": filename}
