class UserProfile {
  const UserProfile({
    required this.id,
    required this.fullName,
    required this.email,
    this.phone,
    required this.role,
  });

  final String id;
  final String fullName;
  final String email;
  final String? phone;
  final String role;

  factory UserProfile.fromMap(Map<String, dynamic> map) => UserProfile(
        id: map['id'] as String,
        fullName: (map['full_name'] ?? '') as String,
        email: (map['email'] ?? '') as String,
        phone: map['phone'] as String?,
        role: (map['role'] ?? 'owner') as String,
      );
}

class VendorProfile {
  const VendorProfile({
    required this.id,
    required this.userId,
    required this.businessName,
    required this.businessDescription,
    required this.contactInformation,
    required this.approvalStatus,
    this.ownerEmail,
  });

  final String id;
  final String userId;
  final String businessName;
  final String businessDescription;
  final String contactInformation;
  final String approvalStatus;
  final String? ownerEmail;

  factory VendorProfile.fromMap(Map<String, dynamic> map) {
    final profile = map['profiles'] as Map<String, dynamic>?;
    return VendorProfile(
      id: map['id'] as String,
      userId: map['user_id'] as String,
      businessName: (map['business_name'] ?? '') as String,
      businessDescription: (map['business_description'] ?? '') as String,
      contactInformation: (map['contact_information'] ?? '') as String,
      approvalStatus: (map['approval_status'] ?? 'pending') as String,
      ownerEmail: profile?['email'] as String?,
    );
  }
}

class Pet {
  const Pet({
    required this.id,
    required this.ownerId,
    required this.name,
    required this.species,
    required this.breed,
    required this.age,
    required this.weight,
    required this.gender,
    required this.allergies,
    this.dietaryPreferences,
    this.imageUrl,
  });

  final String id;
  final String ownerId;
  final String name;
  final String species;
  final String breed;
  final double age;
  final double weight;
  final String gender;
  final String allergies;
  final String? dietaryPreferences;
  final String? imageUrl;

  factory Pet.fromMap(Map<String, dynamic> map) => Pet(
        id: map['id'] as String,
        ownerId: map['owner_id'] as String,
        name: (map['name'] ?? '') as String,
        species: (map['species'] ?? 'Dog') as String,
        breed: (map['breed'] ?? '') as String,
        age: (map['age'] as num).toDouble(),
        weight: (map['weight'] as num).toDouble(),
        gender: (map['gender'] ?? 'Unknown') as String,
        allergies: (map['allergies'] ?? '') as String,
        dietaryPreferences: map['dietary_preferences'] as String?,
        imageUrl: map['image_url'] as String?,
      );
}

class ProductCategory {
  const ProductCategory({
    required this.id,
    required this.name,
    required this.description,
  });

  final String id;
  final String name;
  final String description;

  factory ProductCategory.fromMap(Map<String, dynamic> map) => ProductCategory(
        id: map['id'] as String,
        name: (map['name'] ?? '') as String,
        description: (map['description'] ?? '') as String,
      );
}

class Product {
  const Product({
    required this.id,
    required this.vendorId,
    required this.categoryId,
    required this.name,
    required this.description,
    required this.ingredients,
    required this.nutritionalInformation,
    required this.price,
    required this.stockQuantity,
    this.imageUrl,
    required this.approvalStatus,
    this.rejectionReason,
    this.categoryName,
    this.vendorName,
  });

  final String id;
  final String vendorId;
  final String categoryId;
  final String name;
  final String description;
  final String ingredients;
  final String nutritionalInformation;
  final double price;
  final int stockQuantity;
  final String? imageUrl;
  final String approvalStatus;
  final String? rejectionReason;
  final String? categoryName;
  final String? vendorName;

  factory Product.fromMap(Map<String, dynamic> map) {
    final cat = map['categories'] as Map<String, dynamic>?;
    final vendor = map['vendor_profiles'] as Map<String, dynamic>?;
    return Product(
      id: map['id'] as String,
      vendorId: map['vendor_id'] as String,
      categoryId: map['category_id'] as String,
      name: (map['name'] ?? '') as String,
      description: (map['description'] ?? '') as String,
      ingredients: (map['ingredients'] ?? '') as String,
      nutritionalInformation: (map['nutritional_information'] ?? '') as String,
      price: (map['price'] as num).toDouble(),
      stockQuantity: (map['stock_quantity'] as num).toInt(),
      imageUrl: map['image_url'] as String?,
      approvalStatus: (map['approval_status'] ?? 'pending') as String,
      rejectionReason: map['rejection_reason'] as String?,
      categoryName: cat?['name'] as String?,
      vendorName: vendor?['business_name'] as String?,
    );
  }
}

class OrderItemRecord {
  const OrderItemRecord({
    required this.id,
    required this.productId,
    required this.quantity,
    required this.unitPriceSnapshot,
    required this.subtotal,
    this.productName,
  });

  final String id;
  final String productId;
  final int quantity;
  final double unitPriceSnapshot;
  final double subtotal;
  final String? productName;

  factory OrderItemRecord.fromMap(Map<String, dynamic> map) {
    final prod = map['products'] as Map<String, dynamic>?;
    return OrderItemRecord(
      id: map['id'] as String,
      productId: map['product_id'] as String,
      quantity: (map['quantity'] as num).toInt(),
      unitPriceSnapshot: (map['unit_price_snapshot'] as num).toDouble(),
      subtotal: (map['subtotal'] as num).toDouble(),
      productName: prod?['name'] as String?,
    );
  }
}

class OrderRecord {
  const OrderRecord({
    required this.id,
    required this.totalAmount,
    required this.deliveryAddress,
    required this.paymentMethod,
    required this.orderStatus,
    required this.createdAt,
    this.customerName,
    required this.items,
  });

  final String id;
  final double totalAmount;
  final String deliveryAddress;
  final String paymentMethod;
  final String orderStatus;
  final String createdAt;
  final String? customerName;
  final List<OrderItemRecord> items;

  factory OrderRecord.fromMap(Map<String, dynamic> map) {
    final profile = map['profiles'] as Map<String, dynamic>?;
    final rawItems = (map['order_items'] as List<dynamic>?) ?? const [];
    return OrderRecord(
      id: map['id'] as String,
      totalAmount: (map['total_amount'] as num).toDouble(),
      deliveryAddress: (map['delivery_address'] ?? '') as String,
      paymentMethod: (map['payment_method'] ?? 'COD') as String,
      orderStatus: (map['order_status'] ?? 'Pending') as String,
      createdAt: (map['created_at'] ?? '') as String,
      customerName:
          (profile?['full_name'] ?? profile?['email']) as String?,
      items: rawItems
          .map((e) => OrderItemRecord.fromMap(e as Map<String, dynamic>))
          .toList(),
    );
  }
}

class AiRecItem {
  const AiRecItem({
    required this.productId,
    required this.name,
    required this.price,
    required this.stockQuantity,
    required this.ingredients,
    required this.reason,
    required this.limitations,
    required this.allergyWarnings,
    required this.hasAllergyConflict,
    this.imageUrl,
  });

  final String productId;
  final String name;
  final double price;
  final int stockQuantity;
  final String ingredients;
  final String reason;
  final String limitations;
  final List<String> allergyWarnings;
  final bool hasAllergyConflict;
  final String? imageUrl;

  factory AiRecItem.fromMap(Map<String, dynamic> map) => AiRecItem(
        productId: (map['product_id'] ?? '') as String,
        name: (map['name'] ?? '') as String,
        price: (map['price'] as num? ?? 0).toDouble(),
        stockQuantity: (map['stock_quantity'] as num? ?? 0).toInt(),
        ingredients: (map['ingredients'] ?? '') as String,
        reason: (map['reason'] ?? '') as String,
        limitations: (map['limitations'] ?? '') as String,
        allergyWarnings: ((map['allergy_warnings'] as List<dynamic>?) ?? const [])
            .map((e) => e.toString())
            .toList(),
        hasAllergyConflict: (map['has_allergy_conflict'] ?? false) as bool,
        imageUrl: map['image_url'] as String?,
      );
}

class AiRecommendationRecord {
  const AiRecommendationRecord({
    required this.id,
    required this.summary,
    required this.disclaimer,
    required this.createdAt,
    required this.items,
    this.petName,
  });

  final String id;
  final String summary;
  final String disclaimer;
  final String createdAt;
  final List<AiRecItem> items;
  final String? petName;

  factory AiRecommendationRecord.fromMap(Map<String, dynamic> map) {
    final result = (map['recommendation_result'] as Map<String, dynamic>?) ?? {};
    final rawItems = (result['recommendations'] as List<dynamic>?) ?? const [];
    final pet = map['pets'] as Map<String, dynamic>?;
    return AiRecommendationRecord(
      id: map['id'] as String,
      summary: (result['summary'] ?? '') as String,
      disclaimer: (map['disclaimer'] ?? '') as String,
      createdAt: (map['created_at'] ?? '') as String,
      petName: pet?['name'] as String?,
      items: rawItems
          .map((e) => AiRecItem.fromMap(e as Map<String, dynamic>))
          .toList(),
    );
  }
}

class CartItem {
  CartItem({
    required this.productId,
    required this.name,
    required this.price,
    required this.stockQuantity,
    required this.quantity,
    this.imageUrl,
  });

  final String productId;
  final String name;
  final double price;
  final int stockQuantity;
  final String? imageUrl;
  int quantity;
}
