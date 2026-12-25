import assert from "node:assert/strict";
import test from "node:test";

import { trackCourseCtaClick, trackCourseViewItem } from "./analytics.ts";

function withWindow(win, fn) {
  const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, "window");
  const previous = globalThis.window;
  globalThis.window = win;
  try {
    return fn();
  } finally {
    if (hadWindow) globalThis.window = previous;
    else delete globalThis.window;
  }
}

const coursePageWin = () => ({
  gtag: () => {},
  dataLayer: [],
  location: {
    pathname: "/zh/courses/ai-coding-workflow",
    href: "https://opencodeguide.com/zh/courses/ai-coding-workflow?utm_campaign=cli-commands",
  },
});

test("trackCourseViewItem reports view_item with standard items and flat params", () => {
  const calls = [];
  const win = coursePageWin();
  win.gtag = (...args) => calls.push(args);

  withWindow(win, () => {
    trackCourseViewItem({
      course: "ai-coding-workflow",
      courseTitle: "AI Coding Workflow",
      locale: "zh",
      context: "course",
    });
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "event");
  assert.equal(calls[0][1], "view_item");
  const params = calls[0][2];
  assert.equal(params.course, "ai-coding-workflow");
  assert.equal(params.locale, "zh");
  assert.equal(params.context, "course");
  assert.equal("lesson" in params, false);
  assert.equal("value" in params, false);
  assert.deepEqual(params.items, [
    {
      item_id: "ai-coding-workflow",
      item_name: "AI Coding Workflow",
      item_category: "course",
    },
  ]);
  assert.equal(params.page_path, "/zh/courses/ai-coding-workflow");
  assert.match(params.page_location, /utm_campaign=cli-commands/);
  assert.equal(win.dataLayer.length, 0);
});

test("trackCourseViewItem marks free-trial lesson views with context and lesson", () => {
  const calls = [];
  const win = {
    gtag: (...args) => calls.push(args),
    dataLayer: [],
    location: {
      pathname: "/zh/courses/ai-coding-workflow/local-first-vs-cloud",
      href: "https://opencodeguide.com/zh/courses/ai-coding-workflow/local-first-vs-cloud",
    },
  };

  withWindow(win, () => {
    trackCourseViewItem({
      course: "ai-coding-workflow",
      courseTitle: "AI 编程实战",
      locale: "zh",
      context: "trial",
      lesson: "local-first-vs-cloud",
    });
  });

  assert.equal(calls.length, 1);
  const params = calls[0][2];
  assert.equal(params.context, "trial");
  assert.equal(params.lesson, "local-first-vs-cloud");
  assert.equal(params.items[0].item_id, "ai-coding-workflow");
});

test("trackCourseViewItem falls back to dataLayer before gtag loads", () => {
  const dataLayer = [];
  const win = {
    dataLayer,
    location: { pathname: "/en/courses/all-access", href: "https://opencodeguide.com/en/courses/all-access" },
  };

  withWindow(win, () => {
    trackCourseViewItem({
      course: "all-access",
      courseTitle: "All Access",
      locale: "en",
      context: "course",
    });
  });

  assert.equal(dataLayer.length, 1);
  assert.equal(dataLayer[0].event, "view_item");
  assert.equal(dataLayer[0].course, "all-access");
  assert.equal(dataLayer[0].items[0].item_id, "all-access");
});

test("trackCourseViewItem never throws without window, without gtag, or when gtag throws", () => {
  const payload = {
    course: "ai-coding-workflow",
    courseTitle: "AI Coding Workflow",
    locale: "zh",
    context: "course",
  };

  const previous = globalThis.window;
  delete globalThis.window;
  try {
    assert.doesNotThrow(() => trackCourseViewItem(payload));
  } finally {
    if (previous !== undefined) globalThis.window = previous;
  }

  withWindow({ location: { pathname: "/x", href: "https://opencodeguide.com/x" } }, () => {
    assert.doesNotThrow(() => trackCourseViewItem(payload));
  });

  withWindow(
    {
      gtag: () => {
        throw new Error("adblock");
      },
      location: { pathname: "/x", href: "https://opencodeguide.com/x" },
    },
    () => {
      assert.doesNotThrow(() => trackCourseViewItem(payload));
    },
  );
});

test("trackCourseCtaClick still reports course_cta_click unchanged", () => {
  const calls = [];
  const win = {
    gtag: (...args) => calls.push(args),
    dataLayer: [],
    location: { pathname: "/en/cli-commands", href: "https://opencodeguide.com/en/cli-commands/" },
  };

  withWindow(win, () => {
    trackCourseCtaClick({
      course: "all-access",
      placement: "cli-commands",
      locale: "en",
      cta: "course",
      destination: "/en/courses/all-access",
    });
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0][1], "course_cta_click");
  assert.equal(calls[0][2].placement, "cli-commands");
  assert.equal(calls[0][2].cta, "course");
});
