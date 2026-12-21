import 'dart:async';
import 'package:flutter_test/flutter_test.dart';
import 'package:petopia_mobile/models/models.dart';
import 'package:petopia_mobile/state/cart_controller.dart';

Product product({int stock = 3, double price = 25}) => Product(
  id: 'food',
  vendorId: 'vendor',
  categoryId: 'cat',
  name: 'Cat food',
  description: '',
  ingredients: '',
  nutritionalInformation: '',
  price: price,
  stockQuantity: stock,
  approvalStatus: 'approved',
);

void main() {
  late CartController cart;
  setUp(() => cart = CartController());
  tearDown(() => cart.dispose());

  test('Reject invalid quantities and refresh stock and price on add', () {
    expect(cart.addProduct(product(stock: 0)), isFalse);
    expect(cart.addProduct(product(), -2), isFalse);
    expect(cart.addProduct(product(), 2), isTrue);
    expect(cart.addProduct(product(), 2), isFalse);
    expect(cart.totalAmount, 50);
    expect(cart.addProduct(product(stock: 4, price: 30)), isTrue);
    cart.updateQuantity('food', 100);
    expect(cart.itemCount, 4);
    expect(cart.totalAmount, 120);
    cart.updateQuantity('food', 0);
    expect(cart.items, isEmpty);
  });

  test(
    'Only one checkout can run and the basket cannot change during it',
    () async {
      cart.addProduct(product());
      final pending = Completer<void>();
      final first = cart.checkout((_) => pending.future);
      expect(await cart.checkout((_) async => fail('duplicate')), isFalse);
      expect(cart.addProduct(product()), isFalse);
      cart.updateQuantity('food', 0);
      expect(cart.itemCount, 1);
      pending.complete();
      expect(await first, isTrue);
      expect(cart.items, isEmpty);
      expect(cart.placing, isFalse);
    },
  );

  test('Failed checkout keeps items and allows retry', () async {
    cart.addProduct(product());
    await expectLater(
      cart.checkout((_) async => throw StateError('offline')),
      throwsStateError,
    );
    expect(cart.itemCount, 1);
    expect(await cart.checkout((_) async {}), isTrue);
  });
}
