import logging
from datetime import datetime, timedelta, date
from sqlalchemy import inspect, text
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.security import get_password_hash
from app.database.connection import SessionLocal, Base, engine
from app.database.models import (
    User, SellerProfile, ConsumerAddress, Category, Product,
    ProductImage, InventoryTransaction, DeliverySlot, Order,
    OrderItem, Payment, Delivery, DeliveryPartner, Review, Notification
)

logger = logging.getLogger("farm2home.seed")

def ensure_delivery_partner_schema():
    """Add delivery assignment and private rider verification fields to existing databases."""
    with engine.begin() as connection:
        inspector = inspect(connection)
        if "deliveries" in inspector.get_table_names():
            columns = {column["name"] for column in inspector.get_columns("deliveries")}
            if "delivery_partner_id" not in columns:
                connection.execute(text("ALTER TABLE deliveries ADD COLUMN delivery_partner_id INTEGER NULL"))
        if "delivery_partners" in inspector.get_table_names():
            columns = {column["name"] for column in inspector.get_columns("delivery_partners")}
            additions = {
                "verification_document_path": "VARCHAR(500) NULL",
                "verification_document_name": "VARCHAR(255) NULL",
                "verification_document_type": "VARCHAR(40) NULL",
                "verification_status": "VARCHAR(30) NOT NULL DEFAULT 'PENDING'",
            }
            for name, sql_type in additions.items():
                if name not in columns:
                    connection.execute(text(f"ALTER TABLE delivery_partners ADD COLUMN {name} {sql_type}"))
            delivery_columns = {column["name"] for column in inspect(connection).get_columns("deliveries")} if "deliveries" in inspector.get_table_names() else set()
            if "delivery_partner_id" in delivery_columns:
                # Old roster rows have no submitted proof, so clear only their unshipped assignments.
                connection.execute(text(
                    "UPDATE deliveries SET delivery_partner_id = NULL, status = 'PENDING' "
                    "WHERE delivery_partner_id IN ("
                    "SELECT id FROM delivery_partners WHERE verification_status <> 'VERIFIED' OR is_active = FALSE"
                    ") AND status NOT IN ('PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED') "
                    "AND order_id IN (SELECT id FROM orders WHERE status NOT IN ('OUT_FOR_DELIVERY', 'DELIVERED', 'REFUNDED'))"
                ))

def seed_database():
    """Initializes tables and seeds production-grade baseline data."""
    Base.metadata.create_all(bind=engine)
    ensure_delivery_partner_schema()
    db: Session = SessionLocal()

    try:
        logger.info("Checking database initialization...")

        # 1. Seed Admin
        admin_user = db.query(User).filter(User.email == settings.ADMIN_DEFAULT_EMAIL).first()
        if not admin_user:
            admin_user = User(
                email=settings.ADMIN_DEFAULT_EMAIL,
                phone="+919876543210",
                hashed_password=get_password_hash(settings.ADMIN_DEFAULT_PASSWORD),
                full_name=settings.ADMIN_DEFAULT_NAME,
                role="ADMIN",
                is_active=True
            )
            db.add(admin_user)
            db.commit()
            db.refresh(admin_user)
            logger.info(f"Created default Administrator: {admin_user.email}")

        # 2. Seed Categories
        categories_data = [
            {"name": "Vegetables", "slug": "vegetables", "description": "Freshly harvested organic and farm-fresh vegetables", "image_url": "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400"},
            {"name": "Fruits", "slug": "fruits", "description": "Sun-ripened orchard fresh seasonal and perennial fruits", "image_url": "https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=400"},
            {"name": "Grains & Cereals", "slug": "grains-cereals", "description": "Paddy, Basmati rice, wheat, millets, and unpolished farm grains", "image_url": "https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400"},
            {"name": "Pulses", "slug": "pulses", "description": "High-protein Toor dal, Moong dal, Chana dal directly from pulse farmers", "image_url": "https://images.unsplash.com/photo-1515543237350-b3eea1ec8082?w=400"},
            {"name": "Oilseeds", "slug": "oilseeds", "description": "Groundnut, mustard, sesame seeds and cold-pressed pure oils", "image_url": "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400"},
            {"name": "Spices & Herbs", "slug": "spices-herbs", "description": "Natural turmeric, red chilli, coriander, black pepper, and fresh culinary herbs", "image_url": "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=400"},
            {"name": "Dairy & Farm Fresh", "slug": "dairy-farm-fresh", "description": "A2 cow milk, traditional curd, desi ghee, and organic farm honey", "image_url": "https://images.unsplash.com/photo-1527153857715-3908f2ae5e81?w=400"},
        ]

        category_map = {}
        for cat in categories_data:
            existing = db.query(Category).filter(Category.slug == cat["slug"]).first()
            if not existing:
                existing = Category(**cat)
                db.add(existing)
                db.commit()
                db.refresh(existing)
            category_map[cat["slug"]] = existing

        # 3. Seed Farmers (Sellers)
        farmers_data = [
            {
                "user": {
                    "email": "ramesh.patel@farm2home.in",
                    "phone": "+919440112233",
                    "full_name": "Ramesh Patel",
                    "role": "SELLER",
                    "hashed_password": get_password_hash(settings.DEMO_SELLER_PASSWORD)
                },
                "profile": {
                    "farm_name": "Patel Organic Green Acres",
                    "farm_address": "Sy No. 44, Chevella Road, Shabad Mandal",
                    "village_town": "Shabad",
                    "district": "Rangareddy",
                    "state": "Telangana",
                    "pin_code": "501504",
                    "latitude": 17.1583,
                    "longitude": 78.1422,
                    "main_crops": "Tomatoes, Bell Peppers, Spinach, Coriander",
                    "bank_account_no": "918237465012",
                    "ifsc_code": "SBIN0012345",
                    "status": "APPROVED",
                    "delivery_radius_km": 35.0,
                    "daily_order_capacity": 40
                },
                "slots": [
                    {"start_time": "08:00", "end_time": "11:00", "slot_label": "Morning (8 AM - 11 AM)", "max_capacity": 15},
                    {"start_time": "16:00", "end_time": "19:00", "slot_label": "Evening (4 PM - 7 PM)", "max_capacity": 15}
                ],
                "products": [
                    {
                        "name": "Farm Fresh Desi Tomatoes",
                        "category_slug": "vegetables",
                        "description": "Naturally ripened, vine-harvested country tomatoes. Rich in lycopene and perfect for Indian curries and rasam.",
                        "unit": "kg",
                        "price_per_unit": 28.0,
                        "min_order_quantity": 1.0,
                        "stock_quantity": 250.0,
                        "harvest_date": date.today() - timedelta(days=1),
                        "shelf_life_days": 6,
                        "quality_grade": "A",
                        "image_url": "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=500"
                    },
                    {
                        "name": "Crisp Green Bell Peppers (Capsicum)",
                        "category_slug": "vegetables",
                        "description": "Shade-net cultivated thick-walled fresh capsicum. Crisp texture with sweet natural aroma.",
                        "unit": "kg",
                        "price_per_unit": 45.0,
                        "min_order_quantity": 0.5,
                        "stock_quantity": 120.0,
                        "harvest_date": date.today(),
                        "shelf_life_days": 7,
                        "quality_grade": "A",
                        "image_url": "https://images.unsplash.com/photo-1563565375-f3fdfdbefa83?w=500"
                    },
                    {
                        "name": "Organic Palak (Spinach)",
                        "category_slug": "vegetables",
                        "description": "Tender leaf organic spinach grown with zero chemical pesticides. Washed in clean well water.",
                        "unit": "bunch",
                        "price_per_unit": 18.0,
                        "min_order_quantity": 2.0,
                        "stock_quantity": 80.0,
                        "harvest_date": date.today(),
                        "shelf_life_days": 3,
                        "quality_grade": "A",
                        "image_url": "https://images.unsplash.com/photo-1576045057995-568f588f82fb?w=500"
                    }
                ]
            },
            {
                "user": {
                    "email": "laxmi.reddy@farm2home.in",
                    "phone": "+919848123456",
                    "full_name": "Laxmi Narayana Reddy",
                    "role": "SELLER",
                    "hashed_password": get_password_hash(settings.DEMO_SELLER_PASSWORD)
                },
                "profile": {
                    "farm_name": "Sita-Ram Agro Orchards & Grains",
                    "farm_address": "Kandukur Road, Maheshwaram",
                    "village_town": "Maheshwaram",
                    "district": "Rangareddy",
                    "state": "Telangana",
                    "pin_code": "501359",
                    "latitude": 17.1350,
                    "longitude": 78.4320,
                    "main_crops": "Mangoes, Guava, Basmati Rice, Toor Dal",
                    "bank_account_no": "620194857201",
                    "ifsc_code": "HDFC0001824",
                    "status": "APPROVED",
                    "delivery_radius_km": 40.0,
                    "daily_order_capacity": 50
                },
                "slots": [
                    {"start_time": "09:00", "end_time": "12:00", "slot_label": "Morning (9 AM - 12 PM)", "max_capacity": 20},
                    {"start_time": "15:00", "end_time": "18:00", "slot_label": "Afternoon (3 PM - 6 PM)", "max_capacity": 20}
                ],
                "products": [
                    {
                        "name": "Organic Banganapalli Mangoes",
                        "category_slug": "fruits",
                        "description": "Tree-ripened, carbide-free geographical indication GI certified sweet Banganapalli mangoes directly from our orchard.",
                        "unit": "kg",
                        "price_per_unit": 110.0,
                        "min_order_quantity": 2.0,
                        "stock_quantity": 400.0,
                        "harvest_date": date.today() - timedelta(days=2),
                        "shelf_life_days": 8,
                        "quality_grade": "A",
                        "image_url": "https://images.unsplash.com/photo-1553279768-865429fa0078?w=500"
                    },
                    {
                        "name": "Single-Origin Traditional Toor Dal",
                        "category_slug": "pulses",
                        "description": "Unpolished desi pigeon peas, sun-dried and gently milled without artificial oil or water polishing. High protein.",
                        "unit": "kg",
                        "price_per_unit": 140.0,
                        "min_order_quantity": 1.0,
                        "stock_quantity": 500.0,
                        "harvest_date": date.today() - timedelta(days=15),
                        "shelf_life_days": 180,
                        "quality_grade": "A",
                        "image_url": "https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500"
                    },
                    {
                        "name": "Aromatic Sona Masoori Raw Rice (Aged 1 Year)",
                        "category_slug": "grains-cereals",
                        "description": "Light, fluffy, and aromatic medium grain rice harvested from canal-irrigated fields. Aged naturally for 12 months.",
                        "unit": "kg",
                        "price_per_unit": 62.0,
                        "min_order_quantity": 5.0,
                        "stock_quantity": 1500.0,
                        "harvest_date": date.today() - timedelta(days=60),
                        "shelf_life_days": 365,
                        "quality_grade": "A",
                        "image_url": "https://images.unsplash.com/photo-1586201375761-83865001e31c?w=500"
                    }
                ]
            },
            {
                "user": {
                    "email": "venkat.rao@farm2home.in",
                    "phone": "+919701554433",
                    "full_name": "Venkat Rao",
                    "role": "SELLER",
                    "hashed_password": get_password_hash(settings.DEMO_SELLER_PASSWORD)
                },
                "profile": {
                    "farm_name": "Krishna Valley Dairy & Turmeric",
                    "farm_address": "Near Nizam College Outpost, Shamshabad",
                    "village_town": "Shamshabad",
                    "district": "Rangareddy",
                    "state": "Telangana",
                    "pin_code": "501218",
                    "latitude": 17.2543,
                    "longitude": 78.3984,
                    "main_crops": "Turmeric, Ginger, Desi Ghee",
                    "bank_account_no": "104928475920",
                    "ifsc_code": "ICIC0000421",
                    "status": "APPROVED",
                    "delivery_radius_km": 30.0,
                    "daily_order_capacity": 30
                },
                "slots": [
                    {"start_time": "07:00", "end_time": "10:00", "slot_label": "Early Morning (7 AM - 10 AM)", "max_capacity": 20}
                ],
                "products": [
                    {
                        "name": "High Curcumin Lakadong Turmeric Powder",
                        "category_slug": "spices-herbs",
                        "description": "Stone-ground turmeric with >6.5% natural curcumin content. No artificial colors, preservatives, or lead chromate.",
                        "unit": "gram",
                        "price_per_unit": 0.45,  # 450 per kg
                        "min_order_quantity": 250.0,
                        "stock_quantity": 50000.0,
                        "harvest_date": date.today() - timedelta(days=20),
                        "shelf_life_days": 365,
                        "quality_grade": "A",
                        "image_url": "https://www.livingrootsusa.com/cdn/shop/files/Turmeric_Product_3.webp?v=1770350714&width=800"
                    },
                    {
                        "name": "Desi Gir Cow Bilona Ghee (A2)",
                        "category_slug": "dairy-farm-fresh",
                        "description": "Handcrafted using traditional Vedic curd-churning (Bilona) method over slow wood fire. Golden granular texture.",
                        "unit": "litre",
                        "price_per_unit": 1450.0,
                        "min_order_quantity": 0.5,
                        "stock_quantity": 40.0,
                        "harvest_date": date.today() - timedelta(days=3),
                        "shelf_life_days": 180,
                        "quality_grade": "A",
                        "image_url": "https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?w=500"
                    }
                ]
            }
        ]

        def extra(name, category, description, unit, price, stock, shelf_life, image, harvested=None):
            return {
                "name": name, "category_slug": category, "description": description, "unit": unit,
                "price_per_unit": price, "min_order_quantity": 1.0 if unit != "kg" else 0.5,
                "stock_quantity": stock, "harvest_date": harvested or date.today(),
                "shelf_life_days": shelf_life, "quality_grade": "A", "image_url": image
            }

        additional_harvests = {
            "ramesh.patel@farm2home.in": [
                extra("Tender Green Okra", "vegetables", "Young, crisp bhindi picked at dawn for curries and stir-fries.", "kg", 32, 65, 4, "https://dukaan.b-cdn.net/700x700/webp/201462/e8359db0-9ba5-4061-99d3-3d7121a857d9.png"),
                extra("Purple Brinjal", "vegetables", "Glossy local eggplant with tender flesh, grown near Shabad.", "kg", 38, 54, 5, "https://2.wlimg.com/product_images/bc-500/2026/1/14429886/fresh-brinjal-1768629359-8539858.jpeg"),
                extra("Bottle Gourd (Sorakaya)", "vegetables", "Tender bottle gourd picked young for dal and stew.", "piece", 26, 38, 6, "https://organicmandya.com/cdn/shop/files/BottleGourd.jpg?v=1757077759"),
                extra("Ridge Gourd (Beerakaya)", "vegetables", "Morning-picked ridged gourds for a homestyle curry.", "kg", 42, 32, 4, "https://satvafarm.com/cdn/shop/products/8.png?v=1662796625&width=900"),
                extra("Fresh Drumstick Pods", "vegetables", "Tender moringa pods harvested for sambar and traditional dishes.", "bunch", 28, 40, 5, "https://ultracarepro.in/cdn/shop/articles/6.jpg?v=1726625874&width=900"),
                extra("Sweet Corn", "vegetables", "Sweet, milky kernels in fresh cobs picked before the day warms up.", "piece", 22, 80, 3, "https://images.unsplash.com/photo-1551754655-cd27e38d2076?w=500"),
                extra("Green Chillies", "vegetables", "Bright, crisp green chillies for everyday Telugu cooking.", "kg", 48, 24, 7, "https://img1.exportersindia.com/product_images/bc-full/2024/11/14114451/fresh-green-chilli-1732691170-7705104.jpeg")
            ],
            "laxmi.reddy@farm2home.in": [
                extra("Allahabad Safeda Guava", "fruits", "Fragrant, crisp guavas picked ripe from our orchard.", "kg", 68, 90, 5, "https://img500.exportersindia.com/product_images/bc-500/2025/1/13671462/fresh-allahabad-safeda-guava-1737092298-7805380.jpeg"),
                extra("Red Lady Papaya", "fruits", "Naturally ripened papaya with deep orange flesh.", "kg", 48, 75, 4, "https://www.azistore.in/static/images/fruits/papaya.png"),
                extra("Sweet Lime (Mosambi)", "fruits", "Juicy fresh mosambi from the orchard.", "kg", 72, 60, 10, "https://dukaan.b-cdn.net/700x700/webp/281547/e817926d-3fe2-4c9c-b67a-85f21b40c93e.png"),
                extra("Ruby Pomegranate", "fruits", "Seed-rich pomegranates with a bright sweet-tart finish.", "kg", 145, 42, 14, "https://images.unsplash.com/photo-1590590472679-c56e0ffea277?w=500"),
                extra("Seasonal Custard Apple", "fruits", "A seasonal orchard pick, creamy and naturally sweet.", "kg", 110, 28, 3, "https://im.pluckk.in/unsafe/1200x0/uploads/3153-untitled-design-61.jpg"),
                extra("Farm-Ripened Bananas", "fruits", "Everyday bananas ripened naturally on the bunch.", "dozen", 54, 50, 5, "https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=500")
            ],
            "venkat.rao@farm2home.in": [
                extra("Young Farm Ginger", "spices-herbs", "Fresh aromatic ginger root harvested in small batches.", "kg", 95, 35, 14, "https://opasbizz.in/api/uploads/ginger.jpg"),
                extra("Foxtail Millet", "grains-cereals", "Telangana korra millet, cleaned and ready for wholesome meals.", "kg", 92, 180, 240, "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=500", date.today() - timedelta(days=18)),
                extra("Cold-Pressed Groundnut Oil", "oilseeds", "Small-batch wood-pressed groundnut oil with a nutty aroma.", "litre", 245, 48, 180, "https://thechakkico.com/cdn/shop/files/IMG-3785.png?v=1739993477&width=900", date.today() - timedelta(days=12))
            ]
        }
        for f_data in farmers_data:
            f_data["products"].extend(additional_harvests.get(f_data["user"]["email"], []))
        created_sellers = []
        for f_data in farmers_data:
            user_info = f_data["user"]
            u = db.query(User).filter(User.email == user_info["email"]).first()
            if not u:
                u = User(**user_info, is_active=True)
                db.add(u)
                db.commit()
                db.refresh(u)

            p_info = f_data["profile"]
            sp = db.query(SellerProfile).filter(SellerProfile.user_id == u.id).first()
            if not sp:
                sp = SellerProfile(user_id=u.id, **p_info)
                db.add(sp)
                db.commit()
                db.refresh(sp)
            created_sellers.append(sp)

            # Slots
            for slot in f_data["slots"]:
                existing_slot = db.query(DeliverySlot).filter(
                    DeliverySlot.seller_id == sp.id,
                    DeliverySlot.slot_label == slot["slot_label"]
                ).first()
                if not existing_slot:
                    new_slot = DeliverySlot(seller_id=sp.id, is_active=True, **slot)
                    db.add(new_slot)
            db.commit()

            # Products
            for p in f_data["products"]:
                cat = category_map[p["category_slug"]]
                img_url = p["image_url"]
                product_data = {key: value for key, value in p.items() if key not in ("image_url", "category_slug")}
                existing_prod = db.query(Product).filter(
                    Product.seller_id == sp.id,
                    Product.name == p["name"]
                ).first()
                if not existing_prod:
                    prod = Product(
                        seller_id=sp.id,
                        category_id=cat.id,
                        is_available=True,
                        is_approved=True,
                        **product_data
                    )
                    db.add(prod)
                    db.commit()
                    db.refresh(prod)

                    img = ProductImage(product_id=prod.id, image_url=img_url, is_primary=True)
                    db.add(img)
                    inv = InventoryTransaction(
                        product_id=prod.id,
                        transaction_type="INITIAL_STOCK",
                        quantity=prod.stock_quantity,
                        balance_after=prod.stock_quantity,
                        note="Initial farm harvest inventory seed"
                    )
                    db.add(inv)
                    db.commit()
                else:
                    primary_image = db.query(ProductImage).filter(
                        ProductImage.product_id == existing_prod.id,
                        ProductImage.is_primary == True
                    ).first()
                    if primary_image:
                        primary_image.image_url = img_url
                    else:
                        first_image = db.query(ProductImage).filter(
                            ProductImage.product_id == existing_prod.id
                        ).first()
                        if first_image:
                            first_image.image_url = img_url
                            first_image.is_primary = True
                        else:
                            db.add(ProductImage(product_id=existing_prod.id, image_url=img_url, is_primary=True))
                    db.commit()

        # 4. Seed Consumer Users
        consumers_data = [
            {
                "user": {
                    "email": "priya.sharma@example.com",
                    "phone": "+919811223344",
                    "full_name": "Priya Sharma",
                    "role": "CONSUMER",
                    "hashed_password": get_password_hash(settings.DEMO_CONSUMER_PASSWORD)
                },
                "address": {
                    "label": "Home",
                    "recipient_name": "Priya Sharma",
                    "phone": "+919811223344",
                    "house_building": "Flat 402, Sunshine Heights",
                    "street": "Gachibowli Main Road",
                    "area": "Gachibowli",
                    "landmark": "Opposite Bio Diversity Park",
                    "city": "Hyderabad",
                    "district": "Rangareddy",
                    "state": "Telangana",
                    "pin_code": "500032",
                    "latitude": 17.4401,
                    "longitude": 78.3489,
                    "is_default": True
                }
            },
            {
                "user": {
                    "email": "anand.kumar@example.com",
                    "phone": "+919733445566",
                    "full_name": "Anand Kumar",
                    "role": "CONSUMER",
                    "hashed_password": get_password_hash(settings.DEMO_CONSUMER_PASSWORD)
                },
                "address": {
                    "label": "Apartment",
                    "recipient_name": "Anand Kumar",
                    "phone": "+919733445566",
                    "house_building": "Villa 18, Green Meadows",
                    "street": "Hitec City Road",
                    "area": "Madhapur",
                    "landmark": "Near Inorbit Mall",
                    "city": "Hyderabad",
                    "district": "Rangareddy",
                    "state": "Telangana",
                    "pin_code": "500081",
                    "latitude": 17.4483,
                    "longitude": 78.3915,
                    "is_default": True
                }
            }
        ]

        created_consumers = []
        created_addresses = []
        for c_data in consumers_data:
            c_u = db.query(User).filter(User.email == c_data["user"]["email"]).first()
            if not c_u:
                c_u = User(**c_data["user"], is_active=True)
                db.add(c_u)
                db.commit()
                db.refresh(c_u)
            created_consumers.append(c_u)

            addr_info = c_data["address"]
            addr = db.query(ConsumerAddress).filter(
                ConsumerAddress.user_id == c_u.id,
                ConsumerAddress.pin_code == addr_info["pin_code"]
            ).first()
            if not addr:
                addr = ConsumerAddress(user_id=c_u.id, **addr_info)
                db.add(addr)
                db.commit()
                db.refresh(addr)
            created_addresses.append(addr)

        # 5. Seed Delivered Order & Verified Reviews
        first_consumer = created_consumers[0]
        first_seller = created_sellers[0]
        first_addr = created_addresses[0]

        existing_order = db.query(Order).filter(Order.consumer_id == first_consumer.id).first()
        if not existing_order:
            tomatoes_prod = db.query(Product).filter(Product.seller_id == first_seller.id, Product.name.like("%Tomato%")).first()
            capsicum_prod = db.query(Product).filter(Product.seller_id == first_seller.id, Product.name.like("%Capsicum%")).first()

            if tomatoes_prod and capsicum_prod:
                order_num = f"F2H-{datetime.now().strftime('%Y%m%d')}-0001"
                order = Order(
                    order_number=order_num,
                    consumer_id=first_consumer.id,
                    seller_id=first_seller.id,
                    address_id=first_addr.id,
                    scheduled_delivery_date=str(date.today() - timedelta(days=2)),
                    scheduled_delivery_time_slot="Morning (8 AM - 11 AM)",
                    status="DELIVERED",
                    subtotal=146.0,  # 3kg tomato (84) + 1kg capsicum (45) + platform/tax
                    delivery_fee=40.0,
                    platform_fee=10.0,
                    total_amount=196.0
                )
                db.add(order)
                db.commit()
                db.refresh(order)

                # Order Items
                item1 = OrderItem(
                    order_id=order.id,
                    product_id=tomatoes_prod.id,
                    product_name=tomatoes_prod.name,
                    unit=tomatoes_prod.unit,
                    unit_price=tomatoes_prod.price_per_unit,
                    quantity=3.0,
                    total_price=84.0
                )
                item2 = OrderItem(
                    order_id=order.id,
                    product_id=capsicum_prod.id,
                    product_name=capsicum_prod.name,
                    unit=capsicum_prod.unit,
                    unit_price=capsicum_prod.price_per_unit,
                    quantity=1.0,
                    total_price=45.0
                )
                db.add_all([item1, item2])

                # Payment
                pmt = Payment(
                    order_id=order.id,
                    payment_method="MOCK_TEST",
                    transaction_id=f"TXN-MOCK-{order.id}-99182",
                    amount=196.0,
                    currency="INR",
                    status="SUCCESSFUL"
                )
                db.add(pmt)

                # Delivery
                deliv = Delivery(
                    order_id=order.id,
                    tracking_number=f"TRK-F2H-{order.id}-4821",
                    status="DELIVERED",
                    distance_km=14.8,
                    estimated_delivery_time="10:30 AM",
                    actual_delivery_time="10:15 AM",
                    delivery_notes="Delivered at security gate as requested. Freshness intact."
                )
                db.add(deliv)

                # Review
                rev = Review(
                    order_id=order.id,
                    consumer_id=first_consumer.id,
                    seller_id=first_seller.id,
                    product_id=tomatoes_prod.id,
                    overall_rating=5,
                    freshness_rating=5,
                    quality_rating=5,
                    packaging_rating=5,
                    communication_rating=5,
                    comment="Extremely fresh farm produce! The desi tomatoes have that real countryside fragrance and taste. Will order weekly!",
                    is_reported=False
                )
                db.add(rev)
                db.commit()
                logger.info(f"Seeded completed sample order #{order_num} and verified review.")

        logger.info("Farm2Home baseline database seeding successfully completed.")
    except Exception as e:
        db.rollback()
        logger.error(f"Seeding error: {e}")
        raise e
    finally:
        db.close()

if __name__ == "__main__":
    seed_database()
