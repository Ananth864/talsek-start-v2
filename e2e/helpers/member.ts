import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '../../src/integrations/supabase/database-generated.types'

export function adminClient() {
  const url = process.env.VITE_SUPABASE_URL ?? process.env.SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) {
    throw new Error(
      'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY required for E2E',
    )
  }
  return createClient<Database>(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

export async function signIn(page: Page) {
  await page.goto('/signin')
  await page.waitForLoadState('networkidle')
  await page.getByLabel('Email', { exact: true }).fill(process.env.E2E_EMAIL!)
  await page
    .getByLabel('Password', { exact: true })
    .fill(process.env.E2E_PASSWORD!)
  await page.getByRole('button', { name: /^sign in$/i }).click()
  await expect(page).toHaveURL(/\/dashboard/)
}

// SSR controls can paint before their event listeners attach.
export async function clickUntilEffect(
  clickTarget: () => Locator,
  effect: () => Locator,
) {
  await expect(async () => {
    if (!(await effect().isVisible())) await clickTarget().click()
    await expect(effect()).toBeVisible({ timeout: 2_000 })
  }).toPass({ timeout: 20_000 })
}
