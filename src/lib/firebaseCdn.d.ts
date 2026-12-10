declare module 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js' {
  export interface FirebaseApp {
    readonly name: string;
    readonly options: Record<string, unknown>;
  }
  export function initializeApp(options: Record<string, unknown>, name?: string): FirebaseApp;
}

declare module 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js' {
  import type { FirebaseApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';

  export interface UserInfo {
    readonly uid: string;
    readonly displayName: string | null;
    readonly email: string | null;
    readonly photoURL: string | null;
    readonly providerId: string;
  }

  export interface User extends UserInfo {
    readonly emailVerified: boolean;
    readonly isAnonymous: boolean;
    readonly tenantId: string | null;
    readonly providerData: UserInfo[];
    getIdToken(forceRefresh?: boolean): Promise<string>;
  }

  export interface Auth {
    readonly currentUser: User | null;
  }

  export interface UserCredential {
    readonly user: User;
  }

  export class GoogleAuthProvider {
    setCustomParameters(customOAuthParameters: Record<string, string>): this;
  }

  export function getAuth(app?: FirebaseApp): Auth;
  export function onAuthStateChanged(
    auth: Auth,
    nextOrObserver: (user: User | null) => void,
    error?: (err: Error) => void
  ): () => void;
  export function signInWithPopup(auth: Auth, provider: GoogleAuthProvider): Promise<UserCredential>;
  export function signOut(auth: Auth): Promise<void>;
}

declare module 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js' {
  import type { FirebaseApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';

  export interface Firestore {}
  export interface DocumentReference {
    readonly id: string;
    readonly path: string;
  }
  export interface CollectionReference {
    readonly id: string;
    readonly path: string;
  }
  export interface Query {}
  export interface QueryConstraint {}
  export interface FieldValue {}

  export interface Timestamp {
    readonly seconds: number;
    readonly nanoseconds: number;
    toMillis(): number;
  }

  export interface DocumentSnapshot {
    readonly id: string;
    readonly ref: DocumentReference;
    exists(): this is QueryDocumentSnapshot;
    data(): Record<string, unknown> | undefined;
  }

  export interface QueryDocumentSnapshot extends DocumentSnapshot {
    data(): Record<string, unknown>;
  }

  export interface QuerySnapshot {
    readonly docs: QueryDocumentSnapshot[];
    readonly empty: boolean;
    readonly size: number;
  }

  export interface Transaction {
    get(documentRef: DocumentReference): Promise<DocumentSnapshot>;
    set(
      documentRef: DocumentReference,
      data: Record<string, unknown>,
      options?: { merge?: boolean }
    ): Transaction;
    update(documentRef: DocumentReference, data: Record<string, unknown>): Transaction;
    delete(documentRef: DocumentReference): Transaction;
  }

  export interface WriteBatch {
    set(
      documentRef: DocumentReference,
      data: Record<string, unknown>,
      options?: { merge?: boolean }
    ): WriteBatch;
    update(documentRef: DocumentReference, data: Record<string, unknown>): WriteBatch;
    delete(documentRef: DocumentReference): WriteBatch;
    commit(): Promise<void>;
  }

  export function getFirestore(app: FirebaseApp, databaseId?: string): Firestore;
  export function doc(
    firestore: Firestore | CollectionReference,
    path?: string,
    ...pathSegments: string[]
  ): DocumentReference;
  export function collection(
    firestore: Firestore | DocumentReference,
    path: string,
    ...pathSegments: string[]
  ): CollectionReference;
  export function getDoc(reference: DocumentReference): Promise<DocumentSnapshot>;
  export function getDocFromServer(reference: DocumentReference): Promise<DocumentSnapshot>;
  export function getDocs(query: Query | CollectionReference): Promise<QuerySnapshot>;
  export function setDoc(
    reference: DocumentReference,
    data: Record<string, unknown>,
    options?: { merge?: boolean }
  ): Promise<void>;
  export function updateDoc(
    reference: DocumentReference,
    data: Record<string, unknown>
  ): Promise<void>;
  export function deleteDoc(reference: DocumentReference): Promise<void>;
  export function query(
    query: Query | CollectionReference,
    ...queryConstraints: QueryConstraint[]
  ): Query;
  export function where(fieldPath: string, opStr: string, value: unknown): QueryConstraint;
  export function orderBy(fieldPath: string, directionStr?: 'asc' | 'desc'): QueryConstraint;
  export function limit(n: number): QueryConstraint;
  export function serverTimestamp(): FieldValue;
  export function writeBatch(firestore: Firestore): WriteBatch;
  export function runTransaction<T>(
    firestore: Firestore,
    updateFunction: (transaction: Transaction) => Promise<T>
  ): Promise<T>;
}
