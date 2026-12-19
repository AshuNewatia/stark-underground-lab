// Source: https://github.com/thomas-v2/Web-3D-HMI-Demo @ a03d5cc (public/robot.html actionRobot())
// License: ISC (package.json), Thomas Wiens - see licenses/THIRD_PARTY.md
// Changes: extracted from the page into a class working on joint values in radians; the KUKA CAD-derived models are NOT used

/** Rate-limited setpoint -> feedback servo, one per robot axis (HMI/PLC style). */
export class AxisServo {
  constructor({ min, max, speed }) { this.setpoint = 0; this.feedback = 0; this.min = min; this.max = max; this.speed = speed; }
  step(deltaTime) {
    const limit = this.speed * deltaTime;
    this.setpoint = Math.max(this.min, Math.min(this.max, this.setpoint));
    const er = this.setpoint - this.feedback;
    let deltaRot = 0;
    if (er < 0) { deltaRot = -limit; if (deltaRot < er) deltaRot = er; }
    else if (er > 0) { deltaRot = limit; if (deltaRot > er) deltaRot = er; }
    this.feedback += deltaRot;
    return this.feedback;
  }
}
