/**
 * End-to-end smoke coverage for the public entry points.
 *
 * These tests only verify that the landing page and login page render; deeper
 * flows live in dedicated specs.
 */

import { test, expect } from '@playwright/test';

test.describe('Smoke Test', () => {
  test('loads the landing page with the product title', async ({ page }) => {
    await page.goto('/');

    await expect(page).toHaveTitle(/Shadow/i);
  });

  test('renders the login form', async ({ page }) => {
    await page.goto('/login');

    await expect(page.getByRole('heading', { name: /ShadowCoders/i })).toBeVisible();
    await expect(page.getByPlaceholder(/Email address/i)).toBeVisible();
  });
});
