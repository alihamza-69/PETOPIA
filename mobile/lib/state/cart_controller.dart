import 'package:flutter/foundation.dart';
import '../models/models.dart';

class CartController extends ChangeNotifier {
  final List<CartItem> _items = [];
  bool _placing = false;
  bool _disposed = false;

  bool get placing => _placing;

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }

  Future<bool> checkout(Future<void> Function(List<CartItem>) submit) async {
    if (_placing || _items.isEmpty) return false;
    _placing = true;
    notifyListeners();
    try {
      await submit(items);
      _items.clear();
      return true;
    } finally {
      _placing = false;
      if (!_disposed) notifyListeners();
    }
  }

  List<CartItem> get items => List.unmodifiable(_items);
  int get itemCount => _items.fold(0, (sum, item) => sum + item.quantity);
  double get totalAmount =>
      _items.fold(0, (sum, item) => sum + item.price * item.quantity);

  bool addProduct(Product product, [int quantity = 1]) {
    if (_placing) return false;
    final index = _items.indexWhere((i) => i.productId == product.id);
    final next = (index < 0 ? 0 : _items[index].quantity) + quantity;
    if (quantity <= 0 || next > product.stockQuantity) return false;
    final item = CartItem(
      productId: product.id,
      name: product.name,
      price: product.price,
      stockQuantity: product.stockQuantity,
      imageUrl: product.imageUrl,
      quantity: next,
    );
    if (index < 0) {
      _items.add(item);
    } else {
      _items[index] = item;
    }
    notifyListeners();
    return true;
  }

  void updateQuantity(String productId, int quantity) {
    if (_placing) return;
    final idx = _items.indexWhere((i) => i.productId == productId);
    if (idx < 0) return;
    if (quantity <= 0) {
      _items.removeAt(idx);
    } else {
      final max = _items[idx].stockQuantity;
      _items[idx].quantity = quantity > max ? max : quantity;
    }
    notifyListeners();
  }

  void clear() {
    if (_placing) return;
    _items.clear();
    notifyListeners();
  }
}
