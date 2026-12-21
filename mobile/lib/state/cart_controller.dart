import 'package:flutter/foundation.dart';
import '../models/models.dart';

class CartController extends ChangeNotifier {
  final List<CartItem> _items = [];

  List<CartItem> get items => List.unmodifiable(_items);
  int get itemCount => _items.fold(0, (sum, item) => sum + item.quantity);
  double get totalAmount =>
      _items.fold(0, (sum, item) => sum + item.price * item.quantity);

  void addProduct(Product product, [int quantity = 1]) {
    if (product.stockQuantity <= 0) return;
    final idx = _items.indexWhere((i) => i.productId == product.id);
    if (idx >= 0) {
      final next = _items[idx].quantity + quantity;
      _items[idx].quantity =
          next > product.stockQuantity ? product.stockQuantity : next;
    } else {
      _items.add(CartItem(
        productId: product.id,
        name: product.name,
        price: product.price,
        stockQuantity: product.stockQuantity,
        imageUrl: product.imageUrl,
        quantity: quantity > product.stockQuantity
            ? product.stockQuantity
            : quantity,
      ));
    }
    notifyListeners();
  }

  void updateQuantity(String productId, int quantity) {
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

  void remove(String productId) {
    _items.removeWhere((i) => i.productId == productId);
    notifyListeners();
  }

  void clear() {
    _items.clear();
    notifyListeners();
  }
}
