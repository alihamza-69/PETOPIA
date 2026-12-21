# Petopia design diagrams

## Domain model

```mermaid
classDiagram
  class Profile {
    UUID id
    string role
  }
  class Pet {
    UUID owner_id
    string species
    string allergies
  }
  class CareEntry {
    date day
    string kind
    bool done
  }
  class Product {
    string species
    date expires_on
    decimal price
    integer stock_quantity
  }
  class Order {
    UUID checkout_id
    decimal total_amount
    string order_status
  }
  class OrderItem {
    integer quantity
    decimal unit_price_snapshot
  }
  Profile "1" --> "*" Pet : owns
  Pet "1" --> "*" CareEntry
  Pet "1" --> "*" Recommendation
  Profile "1" --> "0..1" VetProfile
  VetProfile "1" --> "*" Slot
  Slot "1" --> "*" Appointment : historical
  Appointment "*" --> "1" Pet
  Profile "1" --> "0..1" Vendor
  Vendor "1" --> "*" Product
  Profile "1" --> "*" Order
  Order "1" *-- "*" OrderItem
  OrderItem "*" --> "1" Product
  Order "1" --> "*" OrderEvent
  Order "1" --> "0..1" ReturnRequest
  Profile "1" --> "*" Post
  Post "0..1" --> "*" Post : replies
```

A slot can have multiple historical cancellations. A partial unique index permits only one non-cancelled appointment per slot.

## Food recommendation sequence

```mermaid
sequenceDiagram
  actor Owner
  participant UI
  participant Edge
  participant DB
  participant Ranker
  Owner->>UI: Select pet
  UI->>Edge: JWT and pet ID
  Edge->>DB: Read pet as caller
  alt Missing or inaccessible
    Edge-->>UI: No accessible pet
  else Authorized
    Edge->>DB: Page approved inventory and fetch feedback
    Edge->>Edge: Filter incompatible and expired items
    alt Empty candidate set
      Edge-->>UI: Explain no match
    else Candidates available
      Edge->>Ranker: Rank shortlist
      Ranker-->>Edge: Suggestions or timeout
      Edge->>Edge: Apply fallback and validate product IDs
      Edge->>DB: Save recommendation with model and reasons
      Edge-->>UI: Ranked items, limitations and warnings
    end
  end
```

## Fulfillment state machine

```mermaid
stateDiagram-v2
  [*] --> Pending
  Pending --> Confirmed
  Confirmed --> Processing
  Processing --> Shipped
  Shipped --> Delivered
  Pending --> Cancelled: Owner or admin
  Confirmed --> Cancelled: Admin
  Processing --> Cancelled: Admin
  Shipped --> Cancelled: Admin
  Cancelled --> [*]
  Delivered --> [*]
```

The diagram shows the vendor path and available cancellations. Administrators can advance an active order past intermediate steps. Return requests use a separate decision record. A return approval does not move funds.

## Checkout sequence

```mermaid
sequenceDiagram
  actor Owner
  participant Client
  participant Checkout
  participant DB
  Owner->>Client: Submit address, cart and coupon
  Client->>Checkout: checkout_v2
  Checkout->>DB: Validate coupon, lock products in ID order
  loop Each shop
    Checkout->>DB: Validate availability, snapshot prices, deduct stock
    Checkout->>DB: Save shared checkout ID and shop discount
    Checkout->>DB: Record timeline and notifications
  end
  alt Any invalid item
    DB-->>Checkout: Roll back all shops
    Checkout-->>Client: Error, preserve cart
  else Successful transaction
    Checkout-->>Client: First order ID
    Client->>DB: Fetch all authorized orders
    Client-->>Owner: Display one order per shop
  end
```

See the [release guide](petopia-2.md) for deployment, testing and evaluation limitations.
