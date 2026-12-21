import 'package:material_ui/material_ui.dart';
import '../models/models.dart';
import '../state/cart_controller.dart';
import 'admin_screens.dart';
import 'care_screen.dart';
import 'marketplace_screen.dart';
import 'owner_screens.dart';
import 'vendor_screens.dart';

class HomeShell extends StatefulWidget {
  const HomeShell({
    super.key,
    required this.profile,
    required this.cart,
    required this.onProfileUpdated,
    required this.onSignOut,
  });

  final UserProfile profile;
  final CartController cart;
  final VoidCallback onProfileUpdated;
  final Future<void> Function() onSignOut;

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _index = 0;
  bool _signingOut = false;

  Future<void> _signOut() async {
    if (_signingOut) return;
    setState(() => _signingOut = true);
    try {
      await widget.onSignOut();
    } finally {
      if (mounted) setState(() => _signingOut = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final role = widget.profile.role;

    late final List<Widget> pages;
    late final List<NavigationDestination> destinations;
    late final List<String> titles;

    if (role == 'admin') {
      titles = ['Admin', 'Products', 'Vendors', 'Categories', 'Orders'];
      pages = [
        const AdminOverviewScreen(),
        const AdminProductsScreen(),
        const AdminVendorsScreen(),
        const AdminCategoriesScreen(),
        const AdminOrdersScreen(),
      ];
      destinations = const [
        NavigationDestination(
          icon: Icon(Icons.dashboard_outlined),
          label: 'Stats',
        ),
        NavigationDestination(
          icon: Icon(Icons.verified_outlined),
          label: 'Products',
        ),
        NavigationDestination(
          icon: Icon(Icons.storefront_outlined),
          label: 'Vendors',
        ),
        NavigationDestination(
          icon: Icon(Icons.category_outlined),
          label: 'Categories',
        ),
        NavigationDestination(
          icon: Icon(Icons.receipt_long_outlined),
          label: 'Orders',
        ),
      ];
    } else if (role == 'vendor') {
      titles = ['My Products', 'Orders', 'Store Profile'];
      pages = [
        const VendorProductsScreen(),
        const VendorOrdersScreen(),
        const VendorProfileScreen(),
      ];
      destinations = const [
        NavigationDestination(
          icon: Icon(Icons.inventory_2_outlined),
          label: 'Products',
        ),
        NavigationDestination(
          icon: Icon(Icons.receipt_long_outlined),
          label: 'Orders',
        ),
        NavigationDestination(icon: Icon(Icons.store_outlined), label: 'Store'),
      ];
    } else {
      titles = ['Marketplace', 'My Pets', 'AI Picks', 'Cart', 'Orders'];
      pages = [
        MarketplaceScreen(cart: widget.cart),
        const PetsScreen(),
        AiRecommendationsScreen(cart: widget.cart),
        CartScreen(
          cart: widget.cart,
          onOrderPlaced: () => setState(() => _index = 4),
        ),
        const OwnerOrdersScreen(),
      ];
      destinations = [
        const NavigationDestination(
          icon: Icon(Icons.storefront_outlined),
          label: 'Shop',
        ),
        const NavigationDestination(
          icon: Icon(Icons.pets_outlined),
          label: 'Pets',
        ),
        const NavigationDestination(
          icon: Icon(Icons.auto_awesome_outlined),
          label: 'AI',
        ),
        NavigationDestination(
          icon: ListenableBuilder(
            listenable: widget.cart,
            builder: (_, __) => Badge(
              isLabelVisible: widget.cart.itemCount > 0,
              label: Text('${widget.cart.itemCount}'),
              child: const Icon(Icons.shopping_cart_outlined),
            ),
          ),
          label: 'Cart',
        ),
        const NavigationDestination(
          icon: Icon(Icons.receipt_long_outlined),
          label: 'Orders',
        ),
      ];
    }

    if (_index >= pages.length) _index = 0;

    return Scaffold(
      appBar: AppBar(
        title: Text(
          titles[_index],
          style: const TextStyle(fontWeight: FontWeight.w700),
        ),
        actions: [
          if (role == 'owner')
            IconButton(
              tooltip: 'Care and label scanner',
              icon: const Icon(Icons.favorite_outline),
              onPressed: () => Navigator.of(
                context,
              ).push(MaterialPageRoute(builder: (_) => const CareScreen())),
            ),
          IconButton(
            tooltip: 'Profile',
            icon: const Icon(Icons.person_outline),
            onPressed: () {
              Navigator.of(context).push(
                MaterialPageRoute(
                  builder: (_) => ProfileScreen(
                    profile: widget.profile,
                    onUpdated: widget.onProfileUpdated,
                  ),
                ),
              );
            },
          ),
          IconButton(
            tooltip: 'Log out',
            icon: const Icon(Icons.logout),
            onPressed: _signingOut ? null : _signOut,
          ),
        ],
      ),
      body: pages[_index],
      bottomNavigationBar: NavigationBar(
        labelBehavior:
            MediaQuery.sizeOf(context).width < 360 && destinations.length > 3
            ? NavigationDestinationLabelBehavior.onlyShowSelected
            : NavigationDestinationLabelBehavior.alwaysShow,
        selectedIndex: _index,
        onDestinationSelected: (idx) => setState(() => _index = idx),
        destinations: destinations,
      ),
    );
  }
}
