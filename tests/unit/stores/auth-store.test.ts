/**
 * Unit tests for the auth store (Zustand).
 * Tests state management for authentication credentials and token.
 */

import { useAuthStore } from '../../../src/renderer/stores/auth-store';

describe('useAuthStore', () => {
  beforeEach(() => {
    // Reset store to initial state before each test
    useAuthStore.getState().reset();
  });

  describe('initial state', () => {
    it('should start with empty credentials', () => {
      const state = useAuthStore.getState();
      expect(state.username).toBe('');
      expect(state.password).toBe('');
      expect(state.token).toBe('');
      expect(state.isAuthenticated).toBe(false);
    });
  });

  describe('setCredentials', () => {
    it('should set username and password', () => {
      useAuthStore.getState().setCredentials('admin', 'secret123');

      const state = useAuthStore.getState();
      expect(state.username).toBe('admin');
      expect(state.password).toBe('secret123');
    });

    it('should not affect isAuthenticated', () => {
      useAuthStore.getState().setCredentials('user', 'pass');
      expect(useAuthStore.getState().isAuthenticated).toBe(false);
    });
  });

  describe('setToken', () => {
    it('should set the token value', () => {
      useAuthStore.getState().setToken('123456');
      expect(useAuthStore.getState().token).toBe('123456');
    });
  });

  describe('setAuthenticated', () => {
    it('should set isAuthenticated to true', () => {
      useAuthStore.getState().setAuthenticated(true);
      expect(useAuthStore.getState().isAuthenticated).toBe(true);
    });

    it('should set isAuthenticated back to false', () => {
      useAuthStore.getState().setAuthenticated(true);
      useAuthStore.getState().setAuthenticated(false);
      expect(useAuthStore.getState().isAuthenticated).toBe(false);
    });
  });

  describe('reset', () => {
    it('should reset all fields to initial values', () => {
      useAuthStore.getState().setCredentials('admin', 'pass');
      useAuthStore.getState().setToken('999');
      useAuthStore.getState().setAuthenticated(true);

      useAuthStore.getState().reset();

      const state = useAuthStore.getState();
      expect(state.username).toBe('');
      expect(state.password).toBe('');
      expect(state.token).toBe('');
      expect(state.isAuthenticated).toBe(false);
    });
  });
});
