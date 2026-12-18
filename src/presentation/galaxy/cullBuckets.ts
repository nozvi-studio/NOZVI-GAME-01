import type Phaser from 'phaser';

/** Extra height kept drawn above and below the screen so fast flings never show a gap. */
export const CULL_MARGIN = 320;

export function bucketVisible(
  bounds: { top: number; bottom: number },
  viewTop: number,
  viewBottom: number,
  margin: number
): boolean {
  if (bounds.top > bounds.bottom) return false;
  return bounds.bottom >= viewTop - margin && bounds.top <= viewBottom + margin;
}

type Bucket = { container: Phaser.GameObjects.Container; top: number; bottom: number };

/**
 * Hides map content that is far off screen. Phaser submits every child of a Container each frame, so the
 * whole campaign map was drawn although one screen shows a sixth of it. Objects go into row buckets
 * (child containers of `parent`, keeping their draw order within one layer); a bucket is shown only when
 * its rows are near the view. Objects' own `visible` stays untouched.
 */
export class CullBuckets {
  private readonly buckets = new Map<number, Bucket>();
  private lastTop = Number.NaN;
  private lastBottom = Number.NaN;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly parent: Phaser.GameObjects.Container,
    private readonly rowHeight = 512
  ) {}

  add(obj: Phaser.GameObjects.GameObject, top: number, bottom: number): void {
    const index = Math.floor((top + bottom) / 2 / this.rowHeight);
    let bucket = this.buckets.get(index);
    if (!bucket) {
      bucket = { container: this.scene.add.container(0, 0), top: Infinity, bottom: -Infinity };
      this.parent.add(bucket.container);
      this.buckets.set(index, bucket);
    }
    bucket.container.add(obj);
    bucket.top = Math.min(bucket.top, top);
    bucket.bottom = Math.max(bucket.bottom, bottom);
    this.lastTop = Number.NaN; // force the next update
  }

  update(viewTop: number, viewBottom: number): void {
    if (Math.abs(viewTop - this.lastTop) < 8 && Math.abs(viewBottom - this.lastBottom) < 8) return;
    this.lastTop = viewTop;
    this.lastBottom = viewBottom;
    for (const bucket of this.buckets.values()) {
      bucket.container.setVisible(bucketVisible(bucket, viewTop, viewBottom, CULL_MARGIN));
    }
  }

  destroy(): void {
    this.buckets.clear();
  }
}
