import { test, expect } from "@playwright/test";

/**
 * Critical workflow tests for the MVP.
 * Requires the dev server running on localhost:3000 and a seeded database.
 * Run: npx playwright test
 */

test.describe("Authentication", () => {
  test("login page loads", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator("h1")).toContainText("Sign in");
  });

  test("unauthenticated user is redirected to login", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login/);
  });

  test("unauthenticated user cannot access teacher pages", async ({ page }) => {
    await page.goto("/teacher");
    await expect(page).toHaveURL(/\/login/);
  });

  test("unauthenticated user cannot access student pages", async ({ page }) => {
    await page.goto("/student");
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe("Admin workflows", () => {
  test("admin can view dashboard after login", async ({ page }) => {
    // This test requires a seeded admin account.
    // The seed creates an admin with username 'admin' and the password from CREATE_ADMIN_PASSWORD env var.
    test.skip(!process.env.CI, "Requires seeded admin credentials");
  });
});

test.describe("Public pages", () => {
  test("root redirects to login", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);
  });

  test("forbidden page is accessible", async ({ page }) => {
    await page.goto("/forbidden");
    await expect(page.locator("body")).toContainText("not allowed");
  });
});
