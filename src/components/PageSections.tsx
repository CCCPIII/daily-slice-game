import { StaticPageShell } from './SiteChrome';

export function HowToPlayPage() {
  return (
    <StaticPageShell
      active="how-to-play"
      eyebrow="Rules & Strategy"
      title="How to Play DailySlice"
      description="Master geometric intuition across 5 escalating polygon cuts released every day at 00:00 UTC."
    >
      <section className="space-y-2">
        <h2 className="text-xl font-extrabold text-gray-900">1. Draw One Straight Laser Cut</h2>
        <p>
          Click and drag (or swipe on mobile) across the polygon in one continuous stroke. As soon
          as you release, exact Sutherland–Hodgman geometry calculates the area percentage of both
          halves.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-extrabold text-gray-900">2. Match the Target Ratio</h2>
        <p>
          Rounds escalate from <strong>50% / 50%</strong> warmups down to asymmetric{' '}
          <strong>40/60</strong>, <strong>30/70</strong>, and razor-thin <strong>25/75</strong>{' '}
          splits. Orientation doesn’t matter—whether the smaller piece lands left or right, only the
          closer split counts.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-extrabold text-gray-900">3. Tips for Bullseye (&le;0.5%) Cuts</h2>
        <p>
          For irregular polygons, don’t eyeball bounding-box width alone—a narrow spike carries far
          less area than a wide base. Visualize the center of mass and bias your line slightly toward
          the heavier side.
        </p>
      </section>
    </StaticPageShell>
  );
}

export function SliceAboutPage() {
  return (
    <StaticPageShell
      active="about"
      eyebrow="About"
      title="Pure Geometry, Zero Server Logic"
      description="DailySlice runs 100% inside your browser using deterministic UTC date seeding and exact polygon clipping math."
    >
      <p>
        Every day at 00:00 UTC, players everywhere receive the exact same 5 polygon challenges—generated
        locally without logins, cookies, or waiting rooms.
      </p>
    </StaticPageShell>
  );
}

export function SlicePrivacyPage() {
  return (
    <StaticPageShell
      active="privacy"
      eyebrow="Privacy Policy"
      title="Local-First Game Privacy Policy"
      description="Effective Date: December 13, 2026"
    >
      <p>
        DailySlice stores only your daily streak and best average score inside your own browser’s{' '}
        <code>localStorage</code>. No gameplay events or personal data leave your device.
      </p>
    </StaticPageShell>
  );
}
