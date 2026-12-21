import 'dart:async';
import 'package:material_ui/material_ui.dart';
import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../state/cart_controller.dart';

class MarketplaceScreen extends StatefulWidget {
  const MarketplaceScreen({super.key, required this.cart});
  final CartController cart;

  @override
  State<MarketplaceScreen> createState() => _MarketplaceScreenState();
}

class _MarketplaceScreenState extends State<MarketplaceScreen> {
  final _searchCtrl = TextEditingController();
  List<ProductCategory> _categories = [];
  List<Product> _products = [];
  String? _selectedCategoryId;
  bool _loading = true;
  int _request = 0;
  Timer? _debounce;

  void _clearFilters() {
    _searchCtrl.clear();
    _selectedCategoryId = null;
    _load();
  }

  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _load({bool refresh = false}) async {
    _debounce?.cancel();
    final request = ++_request;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        if (refresh || _categories.isEmpty)
          ApiService.instance.fetchCategories(),
        ApiService.instance.fetchApprovedProducts(
          search: _searchCtrl.text,
          categoryId: _selectedCategoryId,
        ),
      ]);
      if (!mounted || _request != request) return;
      setState(() {
        if (results.length > 1) {
          _categories = results.first as List<ProductCategory>;
        }
        _products = results.last as List<Product>;
      });
    } catch (e) {
      if (mounted && _request == request) {
        setState(() => _error = friendlyError(e));
      }
    } finally {
      if (mounted && _request == request) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          child: TextField(
            controller: _searchCtrl,
            maxLength: 100,
            textInputAction: TextInputAction.search,
            onChanged: (_) {
              _debounce?.cancel();
              _request++;
              _debounce = Timer(const Duration(milliseconds: 300), _load);
              setState(() {});
            },
            onSubmitted: (_) => _load(),
            decoration: InputDecoration(
              counterText: '',
              hintText: 'Search food or ingredients',
              prefixIcon: const Icon(Icons.search),
              suffixIcon: _searchCtrl.text.isEmpty
                  ? null
                  : IconButton(
                      tooltip: 'Clear search',
                      icon: const Icon(Icons.close),
                      onPressed: () {
                        _searchCtrl.clear();
                        _load();
                      },
                    ),
            ),
          ),
        ),
        SizedBox(
          height: 44,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            children: [
              Padding(
                padding: const EdgeInsets.only(right: 8),
                child: ChoiceChip(
                  label: const Text('All'),
                  selected: _selectedCategoryId == null,
                  onSelected: (_) {
                    _selectedCategoryId = null;
                    _load();
                  },
                ),
              ),
              ..._categories.map(
                (cat) => Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(cat.name),
                    selected: _selectedCategoryId == cat.id,
                    onSelected: (_) {
                      _selectedCategoryId = cat.id;
                      _load();
                    },
                  ),
                ),
              ),
            ],
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () => _load(refresh: true),
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _error != null
                ? EmptyMessage(
                    title: 'Could not load products',
                    subtitle: _error!,
                    action: OutlinedButton(
                      onPressed: _load,
                      child: const Text('Retry'),
                    ),
                  )
                : _products.isEmpty
                ? EmptyMessage(
                    title: 'No products found',
                    subtitle:
                        'Try a different search or check back for new products.',
                    action: OutlinedButton(
                      onPressed: _clearFilters,
                      child: const Text('Clear filters'),
                    ),
                  )
                : ListView.separated(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.all(16),
                    itemCount: _products.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 12),
                    itemBuilder: (context, index) {
                      final p = _products[index];
                      return Card(
                        child: InkWell(
                          borderRadius: BorderRadius.circular(12),
                          onTap: () => Navigator.of(context).push(
                            MaterialPageRoute(
                              builder: (_) => ProductDetailScreen(
                                product: p,
                                cart: widget.cart,
                              ),
                            ),
                          ),
                          child: Padding(
                            padding: const EdgeInsets.all(12),
                            child: Row(
                              children: [
                                ClipRRect(
                                  borderRadius: BorderRadius.circular(8),
                                  child: Container(
                                    width: 78,
                                    height: 78,
                                    color: const Color(0xFFF1F5F9),
                                    child:
                                        p.imageUrl != null &&
                                            p.imageUrl!.isNotEmpty
                                        ? Image.network(
                                            p.imageUrl!,
                                            fit: BoxFit.cover,
                                            errorBuilder: (_, __, ___) =>
                                                const Icon(Icons.pets),
                                          )
                                        : const Icon(
                                            Icons.pets,
                                            color: Color(0xFF94A3B8),
                                          ),
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        p.categoryName ?? 'Pet Food',
                                        style: const TextStyle(
                                          fontSize: 11,
                                          fontWeight: FontWeight.w600,
                                          color: AppTheme.primaryBlue,
                                        ),
                                      ),
                                      Text(
                                        p.name,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: const TextStyle(
                                          fontSize: 15,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                      const SizedBox(height: 4),
                                      Text(
                                        formatPrice(p.price),
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                      Text(
                                        p.stockQuantity > 0
                                            ? '${p.stockQuantity} in stock'
                                            : 'Out of stock',
                                        style: TextStyle(
                                          fontSize: 12,
                                          color: p.stockQuantity > 0
                                              ? const Color(0xFF047857)
                                              : const Color(0xFFB91C1C),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                IconButton.filledTonal(
                                  tooltip: 'Add to cart',
                                  icon: const Icon(Icons.add_shopping_cart),
                                  onPressed: p.stockQuantity <= 0
                                      ? null
                                      : () {
                                          _add(context, widget.cart, p);
                                        },
                                ),
                              ],
                            ),
                          ),
                        ),
                      );
                    },
                  ),
          ),
        ),
      ],
    );
  }
}

class ProductDetailScreen extends StatelessWidget {
  const ProductDetailScreen({
    super.key,
    required this.product,
    required this.cart,
  });

  final Product product;
  final CartController cart;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(product.name)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(12),
            child: Container(
              height: 240,
              color: const Color(0xFFF1F5F9),
              child: product.imageUrl != null && product.imageUrl!.isNotEmpty
                  ? Image.network(product.imageUrl!, fit: BoxFit.cover)
                  : const Icon(Icons.pets, size: 56, color: Color(0xFF94A3B8)),
            ),
          ),
          const SizedBox(height: 16),
          Text(
            product.name,
            style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold),
          ),
          if (product.vendorName != null)
            Text(
              'Sold by ${product.vendorName}',
              style: const TextStyle(color: Color(0xFF64748B)),
            ),
          const SizedBox(height: 8),
          Text(
            formatPrice(product.price),
            style: const TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.bold,
              color: AppTheme.primaryBlue,
            ),
          ),
          const SizedBox(height: 12),
          Text(product.description),
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Ingredients',
                    style: TextStyle(fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    product.ingredients.isNotEmpty
                        ? product.ingredients
                        : 'Not provided by vendor.',
                  ),
                  const SizedBox(height: 12),
                  const Text(
                    'Nutritional Information',
                    style: TextStyle(fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    product.nutritionalInformation.isNotEmpty
                        ? product.nutritionalInformation
                        : 'Not provided by vendor.',
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 20),
          FilledButton.icon(
            onPressed: product.stockQuantity <= 0
                ? null
                : () {
                    _add(context, cart, product);
                  },
            icon: const Icon(Icons.add_shopping_cart),
            label: Text(
              product.stockQuantity > 0 ? 'Add to Cart' : 'Out of Stock',
            ),
          ),
        ],
      ),
    );
  }
}

void _add(BuildContext context, CartController cart, Product product) {
  if (cart.placing) {
    showToast(context, 'Please wait for your order to finish.');
    return;
  }
  final added = cart.addProduct(product);
  showToast(
    context,
    added
        ? 'Added "${product.name}" to cart.'
        : 'You already have the available quantity in your cart.',
  );
}
