export interface ShotCollisionReport {
  firstCueHitBallId: number | null;
  cushionHitAfterContact: boolean;
  cueBallHitCushion: boolean;
  ballCollisions: number;
  cushionCollisions: number;
  maxImpactIntensity: number;
}

export class CollisionManager {
  private ballHandles = new Map<number, number>(); // colliderHandle -> ballId
  private cushionHandles = new Set<number>();
  private report: ShotCollisionReport = this.emptyReport();

  registerBallCollider(handle: number, ballId: number): void {
    this.ballHandles.set(handle, ballId);
  }

  registerCushionCollider(handle: number): void {
    this.cushionHandles.add(handle);
  }

  clearRegistrations(): void {
    this.ballHandles.clear();
    this.cushionHandles.clear();
  }

  resetShotReport(): void {
    this.report = this.emptyReport();
  }

  getShotReport(): ShotCollisionReport {
    return { ...this.report };
  }

  processContact(
    handle1: number,
    handle2: number,
    relativeSpeed: number,
    onBallHit?: (intensity: number) => void,
    onCushionHit?: (intensity: number) => void,
  ): void {
    const b1 = this.ballHandles.get(handle1);
    const b2 = this.ballHandles.get(handle2);
    const isC1 = this.cushionHandles.has(handle1);
    const isC2 = this.cushionHandles.has(handle2);

    // Ball-to-Ball collision
    if (b1 !== undefined && b2 !== undefined) {
      this.report.ballCollisions++;
      if (this.report.firstCueHitBallId === null) {
        if (b1 === 0 && b2 !== 0) this.report.firstCueHitBallId = b2;
        else if (b2 === 0 && b1 !== 0) this.report.firstCueHitBallId = b1;
      }
      const intensity = Math.min(1, relativeSpeed / 6.5);
      if (intensity > this.report.maxImpactIntensity) {
        this.report.maxImpactIntensity = intensity;
      }
      if (intensity > 0.03) {
        onBallHit?.(intensity);
      }
      return;
    }

    // Ball-to-Cushion collision
    if ((b1 !== undefined && isC2) || (b2 !== undefined && isC1)) {
      const ballId = b1 !== undefined ? b1 : b2!;
      this.report.cushionCollisions++;
      if (ballId === 0) this.report.cueBallHitCushion = true;
      if (this.report.firstCueHitBallId !== null) {
        this.report.cushionHitAfterContact = true;
      }
      const intensity = Math.min(1, relativeSpeed / 5.5);
      if (intensity > 0.04) {
        onCushionHit?.(intensity);
      }
    }
  }

  private emptyReport(): ShotCollisionReport {
    return {
      firstCueHitBallId: null,
      cushionHitAfterContact: false,
      cueBallHitCushion: false,
      ballCollisions: 0,
      cushionCollisions: 0,
      maxImpactIntensity: 0,
    };
  }
}
