from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Float, Boolean, DateTime, Date,
    ForeignKey, Text, Numeric, Index, JSON
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database.connection import Base

# ==============================================================================
# 1. USER AUTHENTICATION & CORE ROLES
# ==============================================================================
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    phone = Column(String(30), nullable=True, index=True)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(150), nullable=False)
    role = Column(String(20), nullable=False, default="CONSUMER")  # ADMIN, SELLER, CONSUMER
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    # Relationships
    seller_profile = relationship("SellerProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    addresses = relationship("ConsumerAddress", back_populates="user", cascade="all, delete-orphan")
    orders_placed = relationship("Order", back_populates="consumer", foreign_keys="Order.consumer_id")
    reviews_written = relationship("Review", back_populates="consumer", foreign_keys="Review.consumer_id")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")
    complaints = relationship("Complaint", back_populates="user", cascade="all, delete-orphan")


# ==============================================================================
# 2. SELLER / FARMER PROFILE
# ==============================================================================
class SellerProfile(Base):
    __tablename__ = "seller_profiles"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    farm_name = Column(String(200), nullable=False)
    farm_address = Column(Text, nullable=False)
    village_town = Column(String(100), nullable=True)
    district = Column(String(100), nullable=True)
    state = Column(String(100), nullable=True)
    pin_code = Column(String(10), nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    main_crops = Column(String(255), nullable=True)
    bank_account_no = Column(String(50), nullable=True)
    ifsc_code = Column(String(20), nullable=True)
    verification_doc_url = Column(String(255), nullable=True)
    status = Column(String(20), default="PENDING")
    admin_notes = Column(Text, nullable=True)
    delivery_radius_km = Column(Float, default=25.0)
    daily_order_capacity = Column(Integer, default=50)

    # Relationships
    user = relationship("User", back_populates="seller_profile")
    products = relationship("Product", back_populates="seller", cascade="all, delete-orphan")
    delivery_slots = relationship("DeliverySlot", back_populates="seller", cascade="all, delete-orphan")
    orders_received = relationship("Order", back_populates="seller", foreign_keys="Order.seller_id")
    reviews_received = relationship("Review", back_populates="seller", foreign_keys="Review.seller_id")


# ==============================================================================
# 3. CONSUMER DELIVERY ADDRESSES
# ==============================================================================
class ConsumerAddress(Base):
    __tablename__ = "consumer_addresses"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    label = Column(String(50), default="Home")  # Home, Work, Farmhouse, Other
    recipient_name = Column(String(150), nullable=False)
    phone = Column(String(20), nullable=False)
    house_building = Column(String(255), nullable=False)
    street = Column(String(255), nullable=False)
    area = Column(String(255), nullable=True)
    landmark = Column(String(255), nullable=True)
    city = Column(String(100), nullable=False)
    district = Column(String(100), nullable=True)
    state = Column(String(100), nullable=False)
    pin_code = Column(String(10), nullable=False, index=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    is_default = Column(Boolean, default=False)
    created_at = Column(DateTime, default=func.now())

    # Relationships
    user = relationship("User", back_populates="addresses")
    orders = relationship("Order", back_populates="address")


# ==============================================================================
# 4. CATEGORIES
# ==============================================================================
class Category(Base):
    __tablename__ = "categories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False)
    slug = Column(String(100), unique=True, nullable=False, index=True)
    description = Column(Text, nullable=True)
    image_url = Column(String(255), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=func.now())

    # Relationships
    products = relationship("Product", back_populates="category")


# ==============================================================================
# 5. PRODUCTS & CATALOG
# ==============================================================================
class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    seller_id = Column(Integer, ForeignKey("seller_profiles.id", ondelete="CASCADE"), nullable=False)
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=False)
    name = Column(String(200), nullable=False, index=True)
    description = Column(Text, nullable=True)
    unit = Column(String(20), default="kg")  # kg, gram, litre, bunch, piece
    price_per_unit = Column(Float, nullable=False)
    min_order_quantity = Column(Float, default=1.0)
    stock_quantity = Column(Float, default=0.0)
    harvest_date = Column(Date, nullable=True)
    shelf_life_days = Column(Integer, default=5)
    quality_grade = Column(String(20), default="A")  # Grade A, Grade B, Grade C
    is_available = Column(Boolean, default=True)
    is_approved = Column(Boolean, default=True)  # Admin moderation flag
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    # Relationships
    seller = relationship("SellerProfile", back_populates="products")
    category = relationship("Category", back_populates="products")
    images = relationship("ProductImage", back_populates="product", cascade="all, delete-orphan")
    inventory_logs = relationship("InventoryTransaction", back_populates="product", cascade="all, delete-orphan")
    price_history = relationship("ProductPriceHistory", back_populates="product", cascade="all, delete-orphan")
    order_items = relationship("OrderItem", back_populates="product")


# ==============================================================================
# 6. PRODUCT IMAGES
# ==============================================================================
class ProductImage(Base):
    __tablename__ = "product_images"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    image_url = Column(String(255), nullable=False)
    is_primary = Column(Boolean, default=False)
    created_at = Column(DateTime, default=func.now())

    # Relationships
    product = relationship("Product", back_populates="images")


# ==============================================================================
# 7. INVENTORY TRANSACTION AUDIT LEDGER
# ==============================================================================
class InventoryTransaction(Base):
    __tablename__ = "inventory_transactions"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    transaction_type = Column(String(50), nullable=False)  # INITIAL_STOCK, RESTOCK, ORDER_RESERVED, ORDER_CONFIRMED, ORDER_CANCELLED_RESTORE, MANUAL_ADJUSTMENT
    quantity = Column(Float, nullable=False)  # Positive for addition, negative for deduction
    balance_after = Column(Float, nullable=False)
    reference_order_id = Column(Integer, nullable=True)
    note = Column(Text, nullable=True)
    created_at = Column(DateTime, default=func.now())

    # Relationships
    product = relationship("Product", back_populates="inventory_logs")


# ==============================================================================
# 8. DELIVERY SLOTS
# ==============================================================================
class DeliverySlot(Base):
    __tablename__ = "delivery_slots"

    id = Column(Integer, primary_key=True, index=True)
    seller_id = Column(Integer, ForeignKey("seller_profiles.id", ondelete="CASCADE"), nullable=False)
    day_of_week = Column(Integer, default=-1)  # -1 for all days, 0=Mon, 6=Sun
    start_time = Column(String(10), nullable=False)  # "09:00"
    end_time = Column(String(10), nullable=False)    # "12:00"
    slot_label = Column(String(50), nullable=False)  # "9 AM – 12 PM (Morning)"
    max_capacity = Column(Integer, default=15)
    is_active = Column(Boolean, default=True)

    # Relationships
    seller = relationship("SellerProfile", back_populates="delivery_slots")
    orders = relationship("Order", back_populates="delivery_slot")


# ==============================================================================
# 9. ORDERS
# ==============================================================================
class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    order_number = Column(String(50), unique=True, nullable=False, index=True)
    consumer_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    seller_id = Column(Integer, ForeignKey("seller_profiles.id"), nullable=False)
    address_id = Column(Integer, ForeignKey("consumer_addresses.id"), nullable=False)
    delivery_slot_id = Column(Integer, ForeignKey("delivery_slots.id"), nullable=True)
    scheduled_delivery_date = Column(String(20), nullable=False)
    scheduled_delivery_time_slot = Column(String(50), nullable=False)
    status = Column(String(40), default="ORDER_PLACED", index=True)
    # Statuses: ORDER_PLACED, PAYMENT_PENDING, CONFIRMED, ACCEPTED_BY_SELLER,
    # REJECTED_BY_SELLER, PREPARING, READY_FOR_PICKUP, OUT_FOR_DELIVERY,
    # DELIVERED, CANCELLED, REFUND_INITIATED, REFUNDED
    subtotal = Column(Float, nullable=False)
    delivery_fee = Column(Float, default=0.0)
    platform_fee = Column(Float, default=0.0)
    total_amount = Column(Float, nullable=False)
    cancellation_reason = Column(Text, nullable=True)
    rejected_reason = Column(Text, nullable=True)
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    # Relationships
    consumer = relationship("User", back_populates="orders_placed", foreign_keys=[consumer_id])
    seller = relationship("SellerProfile", back_populates="orders_received", foreign_keys=[seller_id])
    address = relationship("ConsumerAddress", back_populates="orders")
    delivery_slot = relationship("DeliverySlot", back_populates="orders")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")
    payment = relationship("Payment", back_populates="order", uselist=False, cascade="all, delete-orphan")
    delivery = relationship("Delivery", back_populates="order", uselist=False, cascade="all, delete-orphan")
    review = relationship("Review", back_populates="order", uselist=False, cascade="all, delete-orphan")
    refund = relationship("Refund", back_populates="order", uselist=False, cascade="all, delete-orphan")


# ==============================================================================
# 10. ORDER ITEMS
# ==============================================================================
class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    product_name = Column(String(200), nullable=False)
    unit = Column(String(20), nullable=False)
    unit_price = Column(Float, nullable=False)
    quantity = Column(Float, nullable=False)
    total_price = Column(Float, nullable=False)
    created_at = Column(DateTime, default=func.now())

    # Relationships
    order = relationship("Order", back_populates="items")
    product = relationship("Product", back_populates="order_items")


# ==============================================================================
# 11. PAYMENTS
# ==============================================================================
class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), unique=True, nullable=False)
    payment_method = Column(String(30), default="MOCK_TEST")  # RAZORPAY, CASH_ON_DELIVERY, MOCK_TEST
    transaction_id = Column(String(100), unique=True, index=True)
    razorpay_order_id = Column(String(100), nullable=True)
    razorpay_payment_id = Column(String(100), nullable=True)
    razorpay_signature = Column(String(255), nullable=True)
    amount = Column(Float, nullable=False)
    currency = Column(String(10), default="INR")
    status = Column(String(30), default="PENDING")  # PENDING, SUCCESSFUL, FAILED, REFUND_PENDING, REFUNDED
    failure_reason = Column(Text, nullable=True)
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    # Relationships
    order = relationship("Order", back_populates="payment")
    refunds = relationship("Refund", back_populates="payment", cascade="all, delete-orphan")


# ==============================================================================
# 12. DELIVERIES
# ==============================================================================
class DeliveryPartner(Base):
    __tablename__ = "delivery_partners"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    phone = Column(String(30), nullable=False)
    profile_image_url = Column(String(500), nullable=True)
    verification_document_path = Column(String(500), nullable=True)
    verification_document_name = Column(String(255), nullable=True)
    verification_document_type = Column(String(40), nullable=True)
    verification_status = Column(String(30), nullable=False, default="PENDING")
    is_active = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, default=func.now())

    deliveries = relationship("Delivery", back_populates="partner")


class Delivery(Base):
    __tablename__ = "deliveries"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), unique=True, nullable=False)
    delivery_partner_id = Column(Integer, ForeignKey("delivery_partners.id"), nullable=True, index=True)
    tracking_number = Column(String(50), unique=True, nullable=False, index=True)
    status = Column(String(40), default="PENDING")  # PENDING, ASSIGNED, PICKED_UP, OUT_FOR_DELIVERY, DELIVERED, FAILED
    distance_km = Column(Float, default=0.0)
    estimated_delivery_time = Column(String(50), nullable=True)
    actual_delivery_time = Column(String(50), nullable=True)
    delivery_notes = Column(Text, nullable=True)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    # Relationships
    order = relationship("Order", back_populates="delivery")
    partner = relationship("DeliveryPartner", back_populates="deliveries")


# ==============================================================================
# 13. SELLER RATINGS & VERIFIED REVIEWS
# ==============================================================================
class Review(Base):
    __tablename__ = "reviews"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), unique=True, nullable=False)
    consumer_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    seller_id = Column(Integer, ForeignKey("seller_profiles.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=True)
    overall_rating = Column(Integer, nullable=False)  # 1 to 5
    freshness_rating = Column(Integer, default=5)
    quality_rating = Column(Integer, default=5)
    packaging_rating = Column(Integer, default=5)
    communication_rating = Column(Integer, default=5)
    comment = Column(Text, nullable=True)
    review_image_url = Column(String(255), nullable=True)
    is_reported = Column(Boolean, default=False)
    report_reason = Column(Text, nullable=True)
    is_hidden_by_admin = Column(Boolean, default=False)
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    # Relationships
    order = relationship("Order", back_populates="review")
    consumer = relationship("User", back_populates="reviews_written", foreign_keys=[consumer_id])
    seller = relationship("SellerProfile", back_populates="reviews_received", foreign_keys=[seller_id])


# ==============================================================================
# 14. NOTIFICATIONS
# ==============================================================================
class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(200), nullable=False)
    message = Column(Text, nullable=False)
    notification_type = Column(String(50), default="ORDER")  # ORDER, SELLER, SYSTEM, STOCK, AI
    is_read = Column(Boolean, default=False)
    link_url = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=func.now())

    # Relationships
    user = relationship("User", back_populates="notifications")


# ==============================================================================
# 15. COMPLAINTS & DISPUTES
# ==============================================================================
class Complaint(Base):
    __tablename__ = "complaints"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    order_id = Column(Integer, nullable=True)
    subject = Column(String(200), nullable=False)
    description = Column(Text, nullable=False)
    status = Column(String(30), default="OPEN")  # OPEN, IN_REVIEW, RESOLVED, DISMISSED
    admin_notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    # Relationships
    user = relationship("User", back_populates="complaints")


# ==============================================================================
# 16. REFUNDS
# ==============================================================================
class Refund(Base):
    __tablename__ = "refunds"

    id = Column(Integer, primary_key=True, index=True)
    payment_id = Column(Integer, ForeignKey("payments.id", ondelete="CASCADE"), nullable=False)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), unique=True, nullable=False)
    amount = Column(Float, nullable=False)
    reason = Column(Text, nullable=True)
    status = Column(String(30), default="INITIATED")  # INITIATED, COMPLETED, FAILED
    transaction_ref = Column(String(100), nullable=True)
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    # Relationships
    payment = relationship("Payment", back_populates="refunds")
    order = relationship("Order", back_populates="refund")


# ==============================================================================
# 17. AI PREDICTIONS & AUDIT
# ==============================================================================
class AIPrediction(Base):
    __tablename__ = "ai_predictions"

    id = Column(Integer, primary_key=True, index=True)
    prediction_type = Column(String(50), nullable=False)  # PRICE_TREND, DEMAND_FORECAST, QUALITY_GRADE, SPOILAGE_RISK, RECOMMENDATION
    input_payload = Column(Text, nullable=True)  # JSON formatted inputs
    output_result = Column(Text, nullable=True)  # JSON formatted results
    confidence_score = Column(Float, nullable=True)
    product_id = Column(Integer, nullable=True)
    seller_id = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=func.now())


# ==============================================================================
# 18. PRODUCT PRICE HISTORY
# ==============================================================================
class ProductPriceHistory(Base):
    __tablename__ = "product_price_history"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    old_price = Column(Float, nullable=False)
    new_price = Column(Float, nullable=False)
    changed_by_user_id = Column(Integer, nullable=False)
    reason = Column(String(255), nullable=True)
    effective_date = Column(DateTime, default=func.now())

    # Relationships
    product = relationship("Product", back_populates="price_history")

# ==============================================================================
# 19. RECURRING BASKET SUBSCRIPTIONS
# ==============================================================================
class BasketSubscription(Base):
    __tablename__ = "basket_subscriptions"

    id = Column(Integer, primary_key=True, index=True)
    consumer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    seller_id = Column(Integer, ForeignKey("seller_profiles.id", ondelete="CASCADE"), nullable=False)
    address_id = Column(Integer, ForeignKey("consumer_addresses.id"), nullable=False)
    cadence = Column(String(20), nullable=False, default="WEEKLY")
    items = Column(JSON, nullable=False)
    status = Column(String(20), nullable=False, default="ACTIVE")
    next_delivery_date = Column(Date, nullable=False)
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())