# Security Specification - PianoVault

## 1. Data Invariants
- **User Authentication**: The `users/{username}/profile/user_profile` document and the associated library documents can only be read or written if the access path matches the logged-in user. Note: Since the app utilizes username-based custom login stored in Firestore and local session, and Firestore rules authenticate standard firebase auth, we want to ensure standard validation is applied.
- **UserProfile integrity**: A user profile must have a valid `username`, `password`, and `createdAt` timestamp. It cannot be edited once created except to change the password (or not edited at all by other users).
- **Piano integrity**: A piano document must have the required fields: brand, model, type, keys, pedals, rating, condition, etc.
- **Volumetric Limits**:
  - `brand` and `model` must not exceed 128 characters.
  - `notes` must not exceed 2048 characters.
  - `rating` must be between 1 and 10.
  - `keys` must be an integer, typically between 0 and 108.
  - `pedals` must be between 0 and 5.

## 2. The "Dirty Dozen" Payloads (Unauthorized Access vectors)
1. **Foreign Profile Read**: Accessing `users/alice/profile/user_profile` as authenticated user `bob` or unauthenticated.
2. **Foreign Profile Write**: Writing/hijacking `users/alice/profile/user_profile` as `bob`.
3. **Foreign Library Read**: Reading Alice's library collection `users/alice/library/*` as `bob` or unauthenticated.
4. **Foreign Library Write**: Injecting a piano record into Alice's library as `bob`.
5. **Admin Spoofing**: Attempting to bypass validations or writing to non-existent collections.
6. **Volumetric Overflow (Brand)**: Writing a piano with a `brand` string of 1MB.
7. **Volumetric Overflow (Notes)**: Writing a piano with `notes` exceeding 2048 characters.
8. **Invalid Data Type (keys)**: Setting `keys` to a string instead of an integer.
9. **Invalid Rating range**: Setting `rating` to 99 (outside 1-10 bounds).
10. **State short-circuit (Immutability)**: Attempting to modify `createdAt` or `username` on a user profile.
11. **Id Poisoning**: Writing a library document with a 1.5KB document ID containing junk characters.
12. **Ghost Field Write**: Writing a piano with unrequested shadow keys like `isPremium: true` or `isAdmin: true`.

## 3. Test Runner
Below is a conceptual `firestore.rules.test.ts` specification ensuring these return `PERMISSION_DENIED`. We will configure the rules to explicitly prevent these.
