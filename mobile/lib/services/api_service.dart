import 'dart:typed_data';
import 'package:image_picker/image_picker.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../models/models.dart';

class ApiService {
  ApiService._();
  static final instance = ApiService._();

  SupabaseClient get _client => Supabase.instance.client;
  String? get currentUserId => _client.auth.currentUser?.id;

  static const _productSelect =
      'id, vendor_id, category_id, name, description, ingredients, nutritional_information, price, stock_quantity, image_url, approval_status, rejection_reason, categories(name), vendor_profiles(business_name)';

  static const _orderSelect =
      'id, owner_id, total_amount, delivery_address, payment_method, order_status, created_at, profiles(full_name, email), order_items(id, product_id, quantity, unit_price_snapshot, subtotal, products(name))';

  // ---- Profiles ----

  Future<UserProfile?> fetchMyProfile() async {
    final uid = currentUserId;
    if (uid == null) return null;
    final row = await _client
        .from('profiles')
        .select('id, full_name, email, phone, role')
        .eq('id', uid)
        .maybeSingle();
    return row == null ? null : UserProfile.fromMap(row);
  }

  Future<void> updateMyProfile({
    required String fullName,
    String? phone,
  }) async {
    final uid = currentUserId;
    if (uid == null) throw Exception('Not signed in.');
    await _client
        .from('profiles')
        .update({
          'full_name': fullName.trim(),
          'phone': (phone ?? '').trim().isEmpty ? null : phone!.trim(),
        })
        .eq('id', uid);
  }

  Future<List<UserProfile>> fetchAllProfiles() async {
    final rows = await _client
        .from('profiles')
        .select('id, full_name, email, phone, role')
        .order('created_at', ascending: false);
    return (rows as List)
        .map((e) => UserProfile.fromMap(e as Map<String, dynamic>))
        .toList();
  }

  // ---- Storage ----

  Future<String> uploadPickedImage({
    required String bucket,
    required XFile file,
  }) async {
    final uid = currentUserId;
    if (uid == null) throw Exception('Not signed in.');
    final bytes = await file.readAsBytes();
    if (bytes.lengthInBytes > 5 * 1024 * 1024) {
      throw Exception('Image must be 5 MB or smaller.');
    }
    final rawExt = file.name.split('.').last.toLowerCase();
    final ext = ['jpg', 'jpeg', 'png', 'webp'].contains(rawExt)
        ? rawExt
        : 'jpg';
    final contentType = ext == 'png'
        ? 'image/png'
        : ext == 'webp'
        ? 'image/webp'
        : 'image/jpeg';
    final path = '$uid/${DateTime.now().millisecondsSinceEpoch}.$ext';

    await _client.storage
        .from(bucket)
        .uploadBinary(
          path,
          Uint8List.fromList(bytes),
          fileOptions: FileOptions(contentType: contentType, upsert: false),
        );

    if (bucket == 'pet-images') return path;
    return _client.storage.from(bucket).getPublicUrl(path);
  }

  Future<String?> getPetSignedUrl(String? pathOrUrl) async {
    if (pathOrUrl == null || pathOrUrl.isEmpty) return null;
    if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) {
      return pathOrUrl;
    }
    try {
      return await _client.storage
          .from('pet-images')
          .createSignedUrl(pathOrUrl, 3600);
    } catch (_) {
      return null;
    }
  }

  // ---- Pets ----

  Future<List<Pet>> fetchMyPets() async {
    final uid = currentUserId;
    if (uid == null) return [];
    final rows = await _client
        .from('pets')
        .select(
          'id, owner_id, name, species, breed, age, weight, gender, allergies, dietary_preferences, image_url',
        )
        .eq('owner_id', uid)
        .order('created_at', ascending: false);
    return (rows as List)
        .map((e) => Pet.fromMap(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> savePet(Map<String, dynamic> data, {String? petId}) async {
    final uid = currentUserId;
    if (uid == null) throw Exception('Not signed in.');
    if (petId != null) {
      await _client
          .from('pets')
          .update(data)
          .eq('id', petId)
          .eq('owner_id', uid);
    } else {
      await _client.from('pets').insert({...data, 'owner_id': uid});
    }
  }

  Future<void> deletePet(String petId) async {
    final uid = currentUserId;
    if (uid == null) return;
    await _client.from('pets').delete().eq('id', petId).eq('owner_id', uid);
  }

  // ---- Categories ----

  Future<List<ProductCategory>> fetchCategories() async {
    final rows = await _client
        .from('categories')
        .select('id, name, description')
        .order('name', ascending: true);
    return (rows as List)
        .map((e) => ProductCategory.fromMap(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> saveCategory({
    required String name,
    required String description,
    String? id,
  }) async {
    final payload = {'name': name.trim(), 'description': description.trim()};
    if (id != null) {
      await _client.from('categories').update(payload).eq('id', id);
    } else {
      await _client.from('categories').insert(payload);
    }
  }

  Future<void> deleteCategory(String id) async {
    await _client.from('categories').delete().eq('id', id);
  }

  // ---- Products ----

  Future<List<Product>> fetchApprovedProducts({
    String? search,
    String? categoryId,
  }) async {
    var query = _client
        .from('products')
        .select(_productSelect)
        .eq('approval_status', 'approved');
    if (categoryId != null && categoryId.isNotEmpty) {
      query = query.eq('category_id', categoryId);
    }
    final words = RegExp(
      r'[\p{L}\p{N}\p{M}]+',
      unicode: true,
    ).allMatches(search ?? '').map((m) => m[0]!).take(10).toSet();
    for (final term in words) {
      query = query.or(
        'name.ilike.%$term%,description.ilike.%$term%,ingredients.ilike.%$term%',
      );
    }
    final rows = await query.order('created_at', ascending: false);
    return (rows as List)
        .map((e) => Product.fromMap(e as Map<String, dynamic>))
        .toList();
  }

  Future<List<Product>> fetchVendorProducts(String vendorId) async {
    final rows = await _client
        .from('products')
        .select(_productSelect)
        .eq('vendor_id', vendorId)
        .order('created_at', ascending: false);
    return (rows as List)
        .map((e) => Product.fromMap(e as Map<String, dynamic>))
        .toList();
  }

  Future<List<Product>> fetchAllProducts() async {
    final rows = await _client
        .from('products')
        .select(_productSelect)
        .order('created_at', ascending: false);
    return (rows as List)
        .map((e) => Product.fromMap(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> saveProduct({
    required String vendorId,
    required Map<String, dynamic> data,
    String? productId,
  }) async {
    final payload = {
      ...data,
      'approval_status': 'pending',
      'rejection_reason': null,
    };
    if (productId != null) {
      await _client
          .from('products')
          .update(payload)
          .eq('id', productId)
          .eq('vendor_id', vendorId);
    } else {
      await _client.from('products').insert({
        ...payload,
        'vendor_id': vendorId,
      });
    }
  }

  Future<void> deleteProduct(String productId) async {
    await _client.from('products').delete().eq('id', productId);
  }

  Future<void> reviewProduct({
    required String productId,
    required String status,
    String? rejectionReason,
  }) async {
    await _client
        .from('products')
        .update({
          'approval_status': status,
          'rejection_reason': status == 'rejected'
              ? (rejectionReason?.trim().isNotEmpty == true
                    ? rejectionReason!.trim()
                    : 'Rejected by admin.')
              : null,
        })
        .eq('id', productId);
  }

  // ---- Vendors ----

  Future<VendorProfile?> fetchMyVendorProfile() async {
    final uid = currentUserId;
    if (uid == null) return null;
    final row = await _client
        .from('vendor_profiles')
        .select(
          'id, user_id, business_name, business_description, contact_information, approval_status',
        )
        .eq('user_id', uid)
        .maybeSingle();
    return row == null ? null : VendorProfile.fromMap(row);
  }

  Future<void> saveVendorProfile({
    required String businessName,
    required String businessDescription,
    required String contactInformation,
    String? existingId,
  }) async {
    final uid = currentUserId;
    if (uid == null) throw Exception('Not signed in.');
    final payload = {
      'business_name': businessName.trim(),
      'business_description': businessDescription.trim(),
      'contact_information': contactInformation.trim(),
    };
    if (existingId != null) {
      await _client
          .from('vendor_profiles')
          .update(payload)
          .eq('id', existingId)
          .eq('user_id', uid);
    } else {
      await _client.from('vendor_profiles').insert({
        ...payload,
        'user_id': uid,
        'approval_status': 'pending',
      });
    }
  }

  Future<List<VendorProfile>> fetchAllVendors() async {
    final rows = await _client
        .from('vendor_profiles')
        .select(
          'id, user_id, business_name, business_description, contact_information, approval_status, profiles(email)',
        )
        .order('created_at', ascending: false);
    return (rows as List)
        .map((e) => VendorProfile.fromMap(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> reviewVendor(String vendorId, String status) async {
    await _client
        .from('vendor_profiles')
        .update({'approval_status': status})
        .eq('id', vendorId);
  }

  // ---- Orders ----

  Future<List<OrderRecord>> fetchMyOrders() async {
    final uid = currentUserId;
    if (uid == null) return [];
    final rows = await _client
        .from('orders')
        .select(_orderSelect)
        .eq('owner_id', uid)
        .order('created_at', ascending: false);
    return (rows as List)
        .map((e) => OrderRecord.fromMap(e as Map<String, dynamic>))
        .toList();
  }

  Future<List<OrderRecord>> fetchVisibleOrders() async {
    final rows = await _client
        .from('orders')
        .select(_orderSelect)
        .order('created_at', ascending: false);
    return (rows as List)
        .map((e) => OrderRecord.fromMap(e as Map<String, dynamic>))
        .toList();
  }

  Future<String> placeOrderCod({
    required String deliveryAddress,
    required List<CartItem> items,
  }) async {
    final res = await _client.rpc(
      'create_order_cod',
      params: {
        'p_delivery_address': deliveryAddress.trim(),
        'p_items': items
            .map((i) => {'product_id': i.productId, 'quantity': i.quantity})
            .toList(),
      },
    );
    return res as String;
  }

  Future<void> updateOrderStatus(String orderId, String newStatus) async {
    await _client.rpc(
      'update_order_status_by_vendor',
      params: {'p_order_id': orderId, 'p_new_status': newStatus},
    );
  }

  // ---- AI Recommendations ----

  Future<List<AiRecommendationRecord>> fetchMyRecommendations() async {
    final uid = currentUserId;
    if (uid == null) return [];
    final rows = await _client
        .from('ai_recommendations')
        .select('id, recommendation_result, disclaimer, created_at, pets(name)')
        .eq('owner_id', uid)
        .order('created_at', ascending: false);
    return (rows as List)
        .map((e) => AiRecommendationRecord.fromMap(e as Map<String, dynamic>))
        .toList();
  }

  Future<AiRecommendationRecord> generateRecommendation(String petId) async {
    final response = await _client.functions.invoke(
      'ai-recommendation',
      body: {'pet_id': petId},
    );
    final data = response.data;
    if (data is Map<String, dynamic> && data['recommendation'] is Map) {
      return AiRecommendationRecord.fromMap(
        Map<String, dynamic>.from(data['recommendation'] as Map),
      );
    }
    throw Exception(
      data is Map && data['error'] is String
          ? data['error'] as String
          : 'Could not generate AI recommendations.',
    );
  }
}
