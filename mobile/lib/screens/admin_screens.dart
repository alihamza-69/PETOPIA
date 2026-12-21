import 'package:material_ui/material_ui.dart';
import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api_service.dart';

class AdminOverviewScreen extends StatefulWidget {
  const AdminOverviewScreen({super.key});

  @override
  State<AdminOverviewScreen> createState() => _AdminOverviewScreenState();
}

class _AdminOverviewScreenState extends State<AdminOverviewScreen> {
  bool _loading = true;
  int _users = 0, _pendingVendors = 0, _pendingProducts = 0, _orders = 0;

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
        ApiService.instance.fetchAllProfiles(),
        ApiService.instance.fetchAllVendors(),
        ApiService.instance.fetchAllProducts(),
        ApiService.instance.fetchVisibleOrders(),
      ]);
      if (!mounted) return;
      setState(() {
        _users = (results[0] as List).length;
        _pendingVendors = (results[1] as List<VendorProfile>)
            .where((v) => v.approvalStatus == 'pending')
            .length;
        _pendingProducts = (results[2] as List<Product>)
            .where((p) => p.approvalStatus == 'pending')
            .length;
        _orders = (results[3] as List).length;
      });
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    return RefreshIndicator(
      onRefresh: _load,
      child: GridView.count(
        padding: const EdgeInsets.all(16),
        crossAxisCount: 2,
        mainAxisSpacing: 12,
        crossAxisSpacing: 12,
        childAspectRatio: 1.4,
        children: [
          _StatBox('Users', '$_users'),
          _StatBox('Pending Vendors', '$_pendingVendors'),
          _StatBox('Pending Products', '$_pendingProducts'),
          _StatBox('Total Orders', '$_orders'),
        ],
      ),
    );
  }
}

class _StatBox extends StatelessWidget {
  const _StatBox(this.label, this.value);
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              label,
              style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
            ),
            const SizedBox(height: 6),
            Text(
              value,
              style: const TextStyle(fontSize: 26, fontWeight: FontWeight.bold),
            ),
          ],
        ),
      ),
    );
  }
}

class AdminProductsScreen extends StatefulWidget {
  const AdminProductsScreen({super.key});

  @override
  State<AdminProductsScreen> createState() => _AdminProductsScreenState();
}

class _AdminProductsScreenState extends State<AdminProductsScreen> {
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
      final list = await ApiService.instance.fetchAllProducts();
      if (mounted) setState(() => _products = list);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _rejectDialog(Product p) async {
    final ctrl = TextEditingController();
    final reason = await showDialog<String>(
      context: context,
      builder: (_) => AlertDialog(
        title: const Text('Reject product'),
        content: TextField(
          controller: ctrl,
          decoration: const InputDecoration(labelText: 'Rejection reason'),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, ctrl.text.trim()),
            child: const Text('Reject'),
          ),
        ],
      ),
    );
    ctrl.dispose();
    if (reason == null || reason.isEmpty) return;
    try {
      await ApiService.instance.reviewProduct(
        productId: p.id,
        status: 'rejected',
        rejectionReason: reason,
      );
      if (mounted) showToast(context, 'Product rejected.');
      _load();
    } catch (e) {
      if (mounted) showToast(context, friendlyError(e), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _load,
      child: _loading
          ? const Center(child: CircularProgressIndicator())
          : _products.isEmpty
          ? const EmptyMessage(
              title: 'No products',
              subtitle: 'Vendor submissions will appear here.',
            )
          : ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: _products.length,
              separatorBuilder: (_, __) => const SizedBox(height: 12),
              itemBuilder: (context, index) {
                final p = _products[index];
                return Card(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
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
                        Text(
                          '${p.vendorName ?? "Vendor"} · ${formatPrice(p.price)}',
                          style: const TextStyle(
                            fontSize: 12,
                            color: Color(0xFF64748B),
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'Ingredients: ${p.ingredients}',
                          style: const TextStyle(fontSize: 12),
                        ),
                        const SizedBox(height: 8),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.end,
                          children: [
                            TextButton(
                              onPressed: () => _rejectDialog(p),
                              child: const Text('Reject'),
                            ),
                            FilledButton(
                              onPressed: () async {
                                try {
                                  await ApiService.instance.reviewProduct(
                                    productId: p.id,
                                    status: 'approved',
                                  );
                                  if (mounted && context.mounted) {
                                    showToast(context, 'Product approved.');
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
                              child: const Text('Approve'),
                            ),
                          ],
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

class AdminVendorsScreen extends StatefulWidget {
  const AdminVendorsScreen({super.key});

  @override
  State<AdminVendorsScreen> createState() => _AdminVendorsScreenState();
}

class _AdminVendorsScreenState extends State<AdminVendorsScreen> {
  List<VendorProfile> _vendors = [];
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
      final list = await ApiService.instance.fetchAllVendors();
      if (mounted) setState(() => _vendors = list);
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
          : _vendors.isEmpty
          ? const EmptyMessage(
              title: 'No vendors yet',
              subtitle: 'Vendor profiles will appear here for review.',
            )
          : ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: _vendors.length,
              separatorBuilder: (_, __) => const SizedBox(height: 12),
              itemBuilder: (context, index) {
                final v = _vendors[index];
                return Card(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(
                              child: Text(
                                v.businessName,
                                style: const TextStyle(
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ),
                            StatusChip(v.approvalStatus),
                          ],
                        ),
                        Text(
                          v.businessDescription,
                          style: const TextStyle(fontSize: 12),
                        ),
                        const SizedBox(height: 8),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.end,
                          children: [
                            TextButton(
                              onPressed: () async {
                                try {
                                  await ApiService.instance.reviewVendor(
                                    v.id,
                                    'rejected',
                                  );
                                  if (mounted && context.mounted) {
                                    showToast(context, 'Vendor rejected.');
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
                              child: const Text('Reject'),
                            ),
                            FilledButton(
                              onPressed: () async {
                                try {
                                  await ApiService.instance.reviewVendor(
                                    v.id,
                                    'approved',
                                  );
                                  if (mounted && context.mounted) {
                                    showToast(context, 'Vendor approved.');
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
                              child: const Text('Approve'),
                            ),
                          ],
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

class AdminCategoriesScreen extends StatefulWidget {
  const AdminCategoriesScreen({super.key});

  @override
  State<AdminCategoriesScreen> createState() => _AdminCategoriesScreenState();
}

class _AdminCategoriesScreenState extends State<AdminCategoriesScreen> {
  List<ProductCategory> _categories = [];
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
      final list = await ApiService.instance.fetchCategories();
      if (mounted) setState(() => _categories = list);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _addDialog() async {
    final nameCtrl = TextEditingController();
    final descCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: const Text('Add category'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: nameCtrl,
              decoration: const InputDecoration(labelText: 'Name'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: descCtrl,
              decoration: const InputDecoration(labelText: 'Description'),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Save'),
          ),
        ],
      ),
    );
    if (ok == true && nameCtrl.text.trim().isNotEmpty) {
      try {
        await ApiService.instance.saveCategory(
          name: nameCtrl.text,
          description: descCtrl.text,
        );
        if (mounted) showToast(context, 'Category added.');
        _load();
      } catch (e) {
        if (mounted) showToast(context, friendlyError(e), isError: true);
      }
    }
    nameCtrl.dispose();
    descCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      floatingActionButton: FloatingActionButton(
        onPressed: _addDialog,
        child: const Icon(Icons.add),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView.separated(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 80),
              itemCount: _categories.length,
              separatorBuilder: (_, __) => const SizedBox(height: 8),
              itemBuilder: (context, index) {
                final c = _categories[index];
                return Card(
                  child: ListTile(
                    title: Text(
                      c.name,
                      style: const TextStyle(fontWeight: FontWeight.w600),
                    ),
                    subtitle: Text(c.description),
                    trailing: IconButton(
                      icon: const Icon(Icons.delete_outline),
                      onPressed: () async {
                        try {
                          await ApiService.instance.deleteCategory(c.id);
                          _load();
                        } catch (e) {
                          if (mounted && context.mounted) {
                            showToast(context, friendlyError(e), isError: true);
                          }
                        }
                      },
                    ),
                  ),
                );
              },
            ),
    );
  }
}

class AdminOrdersScreen extends StatefulWidget {
  const AdminOrdersScreen({super.key});

  @override
  State<AdminOrdersScreen> createState() => _AdminOrdersScreenState();
}

class _AdminOrdersScreenState extends State<AdminOrdersScreen> {
  static const _statuses = [
    'Pending',
    'Confirmed',
    'Processing',
    'Shipped',
    'Delivered',
    'Cancelled',
  ];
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
              subtitle: 'Platform orders will appear here.',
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
                              '#${o.id.substring(0, 8)} · ${formatPrice(o.totalAmount)}',
                              style: const TextStyle(
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            StatusChip(o.orderStatus),
                          ],
                        ),
                        Text(
                          o.customerName ?? '',
                          style: const TextStyle(
                            fontSize: 12,
                            color: Color(0xFF64748B),
                          ),
                        ),
                        const SizedBox(height: 8),
                        DropdownButtonFormField<String>(
                          initialValue: o.orderStatus,
                          decoration: const InputDecoration(
                            labelText: 'Order status',
                          ),
                          items: _statuses
                              .map(
                                (s) =>
                                    DropdownMenuItem(value: s, child: Text(s)),
                              )
                              .toList(),
                          onChanged: (status) async {
                            if (status == null) return;
                            try {
                              await ApiService.instance.updateOrderStatus(
                                o.id,
                                status,
                              );
                              if (mounted && context.mounted) {
                                showToast(context, 'Order updated to $status.');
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
