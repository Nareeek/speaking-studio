import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import lessons from "../../lib/lessons.json" with { type: "json" };

const lesson = lessons[0];
const answer = "Yesterday I fixed the form because it was slow";

// The hosting gateway normally sets this header after sign-in. Each test uses
// its own user, so tests can run in parallel.
const signIn = (page: Page) =>
  page.route("**/api/**", (route, request) =>
    route.continue({
      headers: { ...request.headers(), "oai-authenticated-user-id": user },
    }),
  );
let user: string;
test.beforeEach(() => {
  user = randomUUID();
});

async function playLesson(page: Page, { record = false } = {}) {
  await page.getByRole("button", { name: "Start lesson" }).click();
  await page.getByRole("button", { name: lesson.choices[lesson.correct] }).click();
  await page.getByRole("button", { name: "Build a sentence" }).click();
  for (const phrase of lesson.build)
    await page.locator("article .row").getByRole("button", { name: phrase, exact: true }).click();
  await page.getByRole("button", { name: "Check sentence" }).click();
  await page.getByRole("button", { name: "Enter the duel" }).click();
  for (let round = 1; round <= 3; round++) {
    await expect(page.getByText(`Round ${round} of 3`)).toBeVisible();
    const next = page.getByRole("button", { name: /^(Next round|Victory)/ });
    // A wrong answer swaps the two options, so the first position wins by the second try.
    await page.locator("button.choice").first().click();
    await expect(page.locator("article p[role=status]")).not.toBeEmpty();
    if (!(await next.isVisible())) await page.locator("button.choice").first().click();
    await next.click();
  }
  if (record) {
    await page.getByRole("button", { name: "Record audio" }).click();
    await expect(page.getByRole("button", { name: /Stop recording · 1s/ })).toBeVisible();
    await page.getByRole("button", { name: /Stop recording/ }).click();
    await expect(page.getByLabel("Preview recording")).toBeVisible();
  }
  await page.getByLabel("Your spoken answer").fill(answer);
  await page.getByRole("button", { name: "Review my answer" }).click();
  await page.getByRole("button", { name: "Finish and save lesson" }).click();
}

test("a guest finishes a lesson and keeps the recording after a reload", async ({ page }) => {
  await page.goto("/");
  await playLesson(page, { record: true });
  await expect(page.getByText("Lesson passed!")).toBeVisible();
  await page.reload();
  await expect(page.getByText("1 of 12 passed")).toBeVisible();
  await page.getByRole("button", { name: "Progress", exact: true }).click();
  await page.locator("details summary").first().click();
  const audio = page.locator("details audio").first();
  await audio.evaluate((element: HTMLAudioElement) => {
    element.muted = true;
    return element.play();
  });
  await expect
    .poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime))
    .toBeGreaterThan(0);
});

test("practice stays available when the account service fails", async ({ page }) => {
  await page.route("**/api/studio", (route) => route.fulfill({ status: 500, body: "" }));
  await page.goto("/");
  await expect(page.getByText("Your account could not be loaded")).toBeVisible();
  await playLesson(page);
  await expect(page.getByText("Lesson passed!")).toBeVisible();
});

test("a lesson saves even when another tab saved first", async ({ page, context }) => {
  await signIn(page);
  await page.goto("/");
  await expect(page.getByText("Saved to your account")).toBeVisible();

  const other = await context.newPage();
  await signIn(other);
  await other.goto("/");
  await other.getByRole("button", { name: "Hero", exact: true }).click();
  await other.getByLabel("Hero name").fill("Second tab");
  await other.getByRole("button", { name: "Save hero" }).click();
  await expect(other.getByText("Hero saved.")).toBeVisible();

  await playLesson(page);
  await expect(page.getByText("Lesson passed!")).toBeVisible();
  await page.reload();
  await expect(page.getByText("1 of 12 passed")).toBeVisible();
  await expect(page.getByText("Second tab")).toBeVisible();
});

test("repeating a flashcard does not push its next review further away", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Flashcards", exact: true }).click();
  for (let i = 0; i < 4; i++) {
    await page.locator("button.face").click();
    await page.getByRole("button", { name: "Easy" }).click();
    await expect(page.getByText("Next review in 2 days.")).toBeVisible();
  }
  await expect(page.getByText("All caught up")).toBeVisible();
  await page.locator("button.face").click();
  await page.getByRole("button", { name: "Easy" }).click();
  await expect(page.getByText(/Extra practice\. This card stays scheduled/)).toBeVisible();
});
