import 'package:material_ui/material_ui.dart';
import 'package:image_picker/image_picker.dart';
import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api_service.dart';

class VendorProfileScreen extends StatefulWidget {
  const VendorProfileScreen({super.key});

  @override
  State<VendorProfileScreen> createState() => _VendorProfileScreenState();
}

class _VendorProfileScreenState extends State<VendorProfileScreen> {
  final _nameCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  final _contactCtrl = TextEditingController();
  VendorProfile? _vendor;
  bool _loading = true;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _descCtrl.dispose();
    _contactCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    if (!mounted) return;
    setState(() => _loading = true);
    try {
      final v = await ApiService.instance.fetchMyVendorProfile();
      if (!mounted) return;
      _vendor = v;
      if (v != null) {
        _nameCtrl.text = v.businessName;
        _descCtrl.text = v.businessDescription;
        _contactCtrl.text = v.contactInformation;
      }
    } catch (e) {
      if (mounted) showToast(context, friendlyError(e), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _save() async {
    if ([
      _nameCtrl,
      _descCtrl,
      _contactCtrl,
    ].any((field) => field.text.trim().isEmpty)) {
      showToast(
        context,
        'Enter your business name, description and contact details.',
        isError: true,
      );
      return;
    }
    setState(() => _saving = true);
    try {
      await ApiService.instance.saveVendorProfile(
        businessName: _nameCtrl.text,
        businessDescription: _descCtrl.text,
        contactInformation: _contactCtrl.text,
        existingId: _vendor?.id,
      );
      await _load();
      if (mounted) showToast(context, 'Vendor profile saved.');
    } catch (e) {
      if (mounted) showToast(context, friendlyError(e), isError: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        if (_vendor != null) ...[
          Align(
            alignment: Alignment.centerLeft,
            child: StatusChip(_vendor!.approvalStatus),
          ),
          const SizedBox(height: 12),
        ],
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                TextField(
                  controller: _nameCtrl,
                  decoration: const InputDecoration(labelText: 'Business name'),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _descCtrl,
                  maxLines: 3,
                  decoration: const InputDecoration(labelText: 'Description'),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _contactCtrl,
                  decoration: const InputDecoration(labelText: 'Contact info'),
                ),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: _saving ? null : _save,
                  child: Text(_saving ? 'Saving...' : 'Save Vendor Profile'),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class VendorProductsScreen extends StatefulWidget {
  const VendorProductsScreen({super.key});

  @override
  State<VendorProductsScreen> createState() => _VendorProductsScreenState();
}

class _VendorProductsScreenState extends State<VendorProductsScreen> {
  VendorProfile? _vendor;
  List<ProductCategory> _categories = [];
  List<Product> _products = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    if (!mounted) return;
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        ApiService.instance.fetchMyVendorProfile(),
        ApiService.instance.fetchCategories(),
      ]);
      final vp = results[0] as VendorProfile?;
      final cats = results[1] as List<ProductCategory>;
      final prods = vp == null
          ? <Product>[]
          : await ApiService.instance.fetchVendorProducts(vp.id);
      if (!mounted) return;
      setState(() {
        _vendor = vp;
        _categories = cats;
        _products = prods;
      });
    } catch (e) {
      if (mounted) showToast(context, friendlyError(e), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _openForm([Product? product]) async {
    if (_vendor == null) {
      showToast(context, 'Create your Store Profile first.', isError: true);
      return;
    }
    final saved = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      builder: (_) => _VendorProductSheet(
        vendorId: _vendor!.id,
        categories: _categories,
        product: product,
      ),
    );
    if (saved == true) _load();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      floatingActionButton: _vendor == null
          ? null
          : FloatingActionButton.extended(
              onPressed: () => _openForm(),
              icon: const Icon(Icons.add),
              label: const Text('Add Product'),
            ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: _loading
            ? const Center(child: CircularProgressIndicator())
            : _vendor == null
            ? const EmptyMessage(
                title: 'Vendor profile required',
                subtitle: 'Open the Store tab to set up your business.',
              )
            : _products.isEmpty
            ? EmptyMessage(
                title: 'No products yet',
                subtitle: 'Submit a product for admin approval.',
                action: FilledButton(
                  onPressed: () => _openForm(),
                  child: const Text('Add Product'),
                ),
              )
            : ListView.separated(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 88),
                itemCount: _products.length,
                separatorBuilder: (_, __) => const SizedBox(height: 12),
                itemBuilder: (context, index) {
                  final p = _products[index];
                  return Card(
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Expanded(
                                child: Text(
                                  p.name,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                              ),
                              StatusChip(p.approvalStatus),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '${formatPrice(p.price)} · Stock: ${p.stockQuantity}',
                          ),
                          if (p.rejectionReason != null &&
                              p.rejectionReason!.isNotEmpty) ...[
                            const SizedBox(height: 6),
                            NoticeBanner(
                              'Rejected: ${p.rejectionReason}',
                              isError: true,
                            ),
                          ],
                          Row(
                            mainAxisAlignment: MainAxisAlignment.end,
                            children: [
                              TextButton(
                                onPressed: () => _openForm(p),
                                child: const Text('Edit'),
                              ),
                              TextButton(
                                onPressed: () async {
                                  try {
                                    await ApiService.instance.deleteProduct(
                                      p.id,
                                    );
                                    if (mounted && context.mounted) {
                                      showToast(context, 'Product deleted.');
                                    }
                                    _load();
                                  } catch (e) {
                                    if (mounted && context.mounted) {
                                      showToast(
                                        context,
                                        friendlyError(e),
                                        isError: true,
                                      );
                                    }
                                  }
                                },
                                child: const Text('Delete'),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
      ),
    );
  }
}

class _VendorProductSheet extends StatefulWidget {
  const _VendorProductSheet({
    required this.vendorId,
    required this.categories,
    this.product,
  });

  final String vendorId;
  final List<ProductCategory> categories;
  final Product? product;

  @override
  State<_VendorProductSheet> createState() => _VendorProductSheetState();
}

class _VendorProductSheetState extends State<_VendorProductSheet> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _nameCtrl;
  late final TextEditingController _descCtrl;
  late final TextEditingController _ingCtrl;
  late final TextEditingController _nutCtrl;
  late final TextEditingController _priceCtrl;
  late final TextEditingController _stockCtrl;
  late String _categoryId;
  XFile? _pickedImage;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    final p = widget.product;
    _nameCtrl = TextEditingController(text: p?.name ?? '');
    _descCtrl = TextEditingController(text: p?.description ?? '');
    _ingCtrl = TextEditingController(text: p?.ingredients ?? '');
    _nutCtrl = TextEditingController(text: p?.nutritionalInformation ?? '');
    _priceCtrl = TextEditingController(text: p?.price.toString() ?? '');
    _stockCtrl = TextEditingController(
      text: p?.stockQuantity.toString() ?? '10',
    );
    _categoryId =
        p?.categoryId ??
        (widget.categories.isNotEmpty ? widget.categories.first.id : '');
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _descCtrl.dispose();
    _ingCtrl.dispose();
    _nutCtrl.dispose();
    _priceCtrl.dispose();
    _stockCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _saving = true);
    try {
      String? imageUrl = widget.product?.imageUrl;
      if (_pickedImage != null) {
        imageUrl = await ApiService.instance.uploadPickedImage(
          bucket: 'product-images',
          file: _pickedImage!,
        );
      }
      await ApiService.instance.saveProduct(
        vendorId: widget.vendorId,
        productId: widget.product?.id,
        data: {
          'category_id': _categoryId,
          'name': _nameCtrl.text.trim(),
          'description': _descCtrl.text.trim(),
          'ingredients': _ingCtrl.text.trim(),
          'nutritional_information': _nutCtrl.text.trim(),
          'price': double.parse(_priceCtrl.text.trim()),
          'stock_quantity': int.parse(_stockCtrl.text.trim()),
          'image_url': imageUrl,
        },
      );
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      if (mounted) showToast(context, friendlyError(e), isError: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(
        16,
        16,
        16,
        MediaQuery.of(context).viewInsets.bottom + 16,
      ),
      child: SingleChildScrollView(
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                widget.product == null ? 'Add Product' : 'Edit Product',
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _nameCtrl,
                decoration: const InputDecoration(labelText: 'Product name'),
                validator: (v) =>
                    (v == null || v.trim().isEmpty) ? 'Required' : null,
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: _categoryId.isNotEmpty ? _categoryId : null,
                decoration: const InputDecoration(labelText: 'Category'),
                items: widget.categories
                    .map(
                      (c) => DropdownMenuItem(value: c.id, child: Text(c.name)),
                    )
                    .toList(),
                onChanged: (v) => setState(() => _categoryId = v ?? ''),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: TextFormField(
                      controller: _priceCtrl,
                      keyboardType: const TextInputType.numberWithOptions(
                        decimal: true,
                      ),
                      decoration: const InputDecoration(
                        labelText: 'Price (PKR)',
                      ),
                      validator: (v) {
                        final n = double.tryParse(v ?? '');
                        return (n == null || n <= 0) ? 'Invalid' : null;
                      },
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextFormField(
                      controller: _stockCtrl,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(labelText: 'Stock'),
                      validator: (v) {
                        final n = int.tryParse(v ?? '');
                        return (n == null || n < 0) ? 'Invalid' : null;
                      },
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              TextFormField(
                controller: _descCtrl,
                maxLines: 2,
                decoration: const InputDecoration(labelText: 'Description'),
                validator: (v) =>
                    (v == null || v.trim().isEmpty) ? 'Required' : null,
              ),
              const SizedBox(height: 10),
              TextFormField(
                controller: _ingCtrl,
                maxLines: 2,
                decoration: const InputDecoration(labelText: 'Ingredients'),
                validator: (v) =>
                    (v == null || v.trim().isEmpty) ? 'Required' : null,
              ),
              const SizedBox(height: 10),
              TextFormField(
                controller: _nutCtrl,
                decoration: const InputDecoration(
                  labelText: 'Nutritional info',
                ),
              ),
              const SizedBox(height: 10),
              OutlinedButton.icon(
                onPressed: () async {
                  final f = await ImagePicker().pickImage(
                    source: ImageSource.gallery,
                  );
                  if (f != null) setState(() => _pickedImage = f);
                },
                icon: const Icon(Icons.photo_outlined),
                label: Text(
                  _pickedImage != null
                      ? _pickedImage!.name
                      : 'Choose Product Image',
                ),
              ),
              const SizedBox(height: 14),
              FilledButton(
                onPressed: _saving ? null : _save,
                child: Text(_saving ? 'Submitting...' : 'Submit for Approval'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class VendorOrdersScreen extends StatefulWidget {
  const VendorOrdersScreen({super.key});

  @override
  State<VendorOrdersScreen> createState() => _VendorOrdersScreenState();
}

class _VendorOrdersScreenState extends State<VendorOrdersScreen> {
  static const _next = {
    'Pending': 'Confirmed',
    'Confirmed': 'Processing',
    'Processing': 'Shipped',
    'Shipped': 'Delivered',
  };
  bool _updating = false;

  Future<void> _advance(OrderRecord order, String next) async {
    if (_updating) return;
    setState(() => _updating = true);
    try {
      await ApiService.instance.updateOrderStatus(order.id, next);
      await _load();
    } catch (e) {
      if (mounted) showToast(context, friendlyError(e), isError: true);
    } finally {
      if (mounted) setState(() => _updating = false);
    }
  }

  List<OrderRecord> _orders = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    if (!mounted) return;
    setState(() => _loading = true);
    try {
      final list = await ApiService.instance.fetchVisibleOrders();
      if (mounted) setState(() => _orders = list);
    } catch (e) {
      if (mounted) showToast(context, friendlyError(e), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _load,
      child: _loading
          ? const Center(child: CircularProgressIndicator())
          : _orders.isEmpty
          ? const EmptyMessage(
              title: 'No orders yet',
              subtitle: 'Orders containing your products appear here.',
            )
          : ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: _orders.length,
              separatorBuilder: (_, __) => const SizedBox(height: 12),
              itemBuilder: (context, index) {
                final o = _orders[index];
                return Card(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              'Order #${o.id.substring(0, 8)}',
                              style: const TextStyle(
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            StatusChip(o.orderStatus),
                          ],
                        ),
                        Text(
                          o.deliveryAddress,
                          style: const TextStyle(
                            fontSize: 12,
                            color: Color(0xFF64748B),
                          ),
                        ),
                        const SizedBox(height: 8),
                        for (final item in o.items)
                          ListTile(
                            contentPadding: EdgeInsets.zero,
                            title: Text(item.productName ?? 'Product'),
                            subtitle: Text('Quantity: ${item.quantity}'),
                            trailing: Text(formatPrice(item.subtotal)),
                          ),
                        if (_next[o.orderStatus] case final next?)
                          FilledButton(
                            onPressed: _updating
                                ? null
                                : () => _advance(o, next),
                            child: Text('Mark as ${next.toLowerCase()}'),
                          ),
                      ],
                    ),
                  ),
                );
              },
            ),
    );
  }
}
