# Amul Kool — Firebase Setup Guide (`amol-kool`)

Your website is wired to Firebase Authentication and Cloud Firestore using the official modular CDN SDK in `firebase-db.js`.

## 1. Enable Firebase Authentication
1. Open [Firebase Console](https://console.firebase.google.com/) → project **`amol-kool`**.
2. Go to **Build → Authentication → Get started**.
3. Under **Sign-in method**, enable:
   - **Email/Password**
   - **Google** (choose a support email and save)
4. Under **Settings → Authorized domains**, ensure `localhost` and `127.0.0.1` are listed (both are normally allowed by default).

## 2. Create Cloud Firestore & Publish Rules
1. Go to **Build → Firestore Database → Create database**.
2. Pick a region (e.g., `asia-south1 (Mumbai)` for lowest latency in India) and start in **production mode**.
3. Open the **Rules** tab, paste the contents of `firestore.rules`, and click **Publish**.

## 3. Firestore Collections Used
| Collection | Purpose | Access |
| --- | --- | --- |
| `users/{uid}` | Saved name, mobile, pincode, address, `favourites[]`, `role` | Owner read/create/update |
| `orders/{orderId}` | Guest & signed-in pack orders (`flavour`, `quantity`, `totalPrice`, `address`, `paymentMethod`, `status`) | Public create; owner read & cancel `pending` |
| `reviews/{reviewId}` | Community star ratings (`1–5`) & tasting reviews | Public read; signed-in create & delete own |
| `pincode_checks/{id}` | Demand logs for pincode availability checks | Public create |
| `stores/{storeId}` | Amul Parlour directory queried by `pincode` | Public read (add via Console) |
| `flavour_stats/{key}` | Live heart/like counters (`rose`, `kesar`, `elaichi`, `badam`) | Public read; `+1` increment only |

## 4. Optional: Seed Sample Stores
In **Firestore Database → Data → Start collection → `stores`**, add documents like:
- `name` *(string)*: `"Amul Parlour Anand Station"`
- `pincode` *(string)*: `"388001"`
