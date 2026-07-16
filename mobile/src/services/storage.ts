import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'auth_token';
const USER_KEY = 'auth_user';

export interface UserSession {
  contactId: string;
  email: string;
  name: string;
}

/**
 * Save the JWT token in secure storage.
 */
export async function saveToken(token: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  } catch (error) {
    console.error('Failed to save secure token:', error);
  }
}

/**
 * Retrieve the JWT token from secure storage.
 */
export async function getToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch (error) {
    console.error('Failed to retrieve secure token:', error);
    return null;
  }
}

/**
 * Delete the JWT token from secure storage.
 */
export async function deleteToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch (error) {
    console.error('Failed to delete secure token:', error);
  }
}

/**
 * Save user profile details in secure storage.
 */
export async function saveUser(user: UserSession): Promise<void> {
  try {
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
  } catch (error) {
    console.error('Failed to save user session:', error);
  }
}

/**
 * Retrieve user profile details from secure storage.
 */
export async function getUser(): Promise<UserSession | null> {
  try {
    const raw = await SecureStore.getItemAsync(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.error('Failed to retrieve user session:', error);
    return null;
  }
}

/**
 * Clear all auth data from secure storage.
 */
export async function clearSession(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(USER_KEY);
  } catch (error) {
    console.error('Failed to clear session:', error);
  }
}
