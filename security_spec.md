# Security Specification — 星語集 Lumina Tales

## 1. Data Invariants
1. **User Profile Isolation**: `/users/{userId}` documents can only be read (`get`), created, or updated by the verified user whose `request.auth.uid == userId`. Collection `list` is strictly forbidden.
2. **Custom Character Ownership**: `/characters/{characterId}` documents must always have `ownerId == request.auth.uid`, valid enum `category`, bounded string lengths matching `firebase-blueprint.json`, immutable `ownerId` and `createdAt`, and server-enforced `request.time` timestamps. Only the owner may `get`, `list`, `create`, `update`, or `delete`.
3. **Conversation Ownership**: `/conversations/{conversationId}` documents must belong to `ownerId == request.auth.uid`, have immutable `ownerId`, `characterId`, and `createdAt`, valid `sceneMood` enum, integer `messageCount` in `[0, 5000]`, and server timestamps.
4. **Master Gate on Messages**: `/conversations/{conversationId}/messages/{messageId}` cannot be read, listed, created, or deleted unless the parent `/conversations/{conversationId}` exists and its `ownerId == request.auth.uid`. Messages are immutable after creation (`allow update: if false`).
5. **Path Variable Hardening**: Every single-document operation (`get`, `create`, `update`, `delete`) validates document IDs via `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Email Write**: Creating `/characters/char_1` when `request.auth.token.email_verified == false`. -> Must return `PERMISSION_DENIED`.
2. **Identity Spoofing on Character Create**: Creating `/characters/char_2` with `ownerId: "victim_uid"` while signed in as `"attacker_uid"`. -> Must return `PERMISSION_DENIED`.
3. **Shadow Field Injection on Character Create**: Creating `/characters/char_3` with an extra ghost key `isFeatured: true`. -> Must return `PERMISSION_DENIED`.
4. **Oversized String Resource Poisoning**: Creating `/characters/char_4` with `name` of 200 characters (exceeds max 40). -> Must return `PERMISSION_DENIED`.
5. **Client Timestamp Forgery**: Creating `/characters/char_5` with a client-supplied past timestamp instead of `request.time`. -> Must return `PERMISSION_DENIED`.
6. **Cross-User PII Profile Read**: User B calling `get` on `/users/userA`. -> Must return `PERMISSION_DENIED`.
7. **Unscoped Collection List Scraping**: User B calling `list` on `/characters` without matching `ownerId == request.auth.uid`. -> Must return `PERMISSION_DENIED`.
8. **Immutable Field Tampering on Update**: User A updating `/characters/char_1` to change `ownerId` or `createdAt`. -> Must return `PERMISSION_DENIED`.
9. **Value Poisoning on Update**: User A updating `/conversations/conv_1` setting `sceneMood: "18+非法模式"` or `messageCount: "not_an_int"`. -> Must return `PERMISSION_DENIED`.
10. **Orphaned / Cross-Owner Message Injection**: User B attempting to create `/conversations/conv_owned_by_A/messages/msg_1` with `ownerId: "userB"`. -> Must return `PERMISSION_DENIED`.
11. **Message Tampering (Update)**: User A attempting to `update` an existing `/conversations/conv_1/messages/msg_1`. -> Must return `PERMISSION_DENIED`.
12. **Document ID Poisoning**: Creating `/characters/invalid$id!with/spaces` or a 200-char document ID. -> Must return `PERMISSION_DENIED`.
