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

## Vendor services and review

The web app uses one vendor login. A vendor may offer several services at once.

```mermaid
flowchart TD
  V[Vendor signs in] --> S[My services]
  S --> Store[Pet store]
  Store --> Shop[Existing store review]
  S --> Clinic[Vet clinic]
  S --> Host[Pet hosting]
  Clinic --> Files[Submit private review files]
  Host --> Files
  Files --> Pending[Admin reviews one service]
  Pending -->|Changes requested or rejected| Edit[Revise application]
  Edit --> Files
  Pending -->|Approved| A{Which service?}
  A -->|Vet| Slots[Publish appointment slots]
  A -->|Host| Calendar[Open boarding calendar]
  A -->|Admin suspends| Closed[Block new requests]
  Closed -->|Admin restores approval| A
```

## Boarding handover

The owner physically leaves the pet with the host and returns later to collect it. Each person confirms from their own account. These actions record a handover without SMS or OTP.

```mermaid
sequenceDiagram
  actor Owner
  participant App as Petopia
  actor Host
  actor Admin
  Owner->>App: Select pet, dates and instructions
  App->>Host: Requested
  Host->>App: Accept
  App->>App: Recheck space for every night
  alt Capacity unavailable
    App-->>Host: Cannot confirm these dates
  else Room available
    App-->>Owner: Confirmed, simulated payment held
    Host->>App: Pet received
    Owner->>App: Confirm handover
    App->>App: Active, create three tasks per night
    loop Each booked night
      Host->>App: Meal, activity and photo updates
      App-->>Owner: Progress and timestamp
      opt A task is over 30 minutes late
        App-->>Host: Update overdue
        App-->>Owner: Update overdue
      end
    end
    opt Trip extended during active stay
      Owner->>App: Request later pickup
      Host->>App: Approve or decline
      App->>App: Only on approval, recheck dates and add nights
    end
    opt Owner or host reports an issue before return
      App-->>Admin: Review in Boarding and reports
    end
    Host->>App: Ready for pickup
    Owner->>App: Pet received back
    alt Report still open
      App-->>Admin: Completed with payment held
      Admin->>App: Resolve or refund
    else No report open
      App->>App: Release held payment, preserve earlier refunds
    end
    Owner->>App: Rate completed stay once
  end
```

Either participant can cancel a requested or confirmed stay with no open report. A cancelled booking does not consume capacity. A host cannot finish pickup on behalf of the owner.

See the [release guide](petopia-2.md) for deployment, testing and evaluation limitations.
