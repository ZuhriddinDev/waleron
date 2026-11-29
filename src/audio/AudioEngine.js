export class AudioEngine {
  constructor(context) {
    this.context = context;
    this.samples = new Map();
    this.pending = new Set();
    this.impulses = new Map();
  }

  loadSample(key) {
    if (this.pending.has(key)) return;
    this.pending.add(key);
    void this._fetchSample(key);
  }

  async _fetchSample(key) {
    for (const extension of ['wav', 'mp3']) {
      try {
        const response = await fetch(`/audio/${key}.${extension}`);
        if (!response.ok || response.headers.get('content-type')?.includes('text/html')) continue;
        const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
        this.samples.set(key, buffer);
        return;
      } catch {
        // The synthesizer remains available through missing or unreadable samples.
      }
    }
  }

  setListener(position, yaw) {
    const listener = this.context.listener;
    if (listener.positionX) {
      const t = this.context.currentTime;
      listener.positionX.setValueAtTime(position.x, t);
      listener.positionY.setValueAtTime(position.y, t);
      listener.positionZ.setValueAtTime(position.z, t);
      listener.forwardX.setValueAtTime(-Math.sin(yaw), t);
      listener.forwardZ.setValueAtTime(-Math.cos(yaw), t);
    } else {
      listener.setPosition(position.x, position.y, position.z);
      listener.setOrientation(-Math.sin(yaw), 0, -Math.cos(yaw), 0, 1, 0);
    }
  }

  spatialNode(position) {
    if (!position || !this.context.createPanner) return null;
    const node = this.context.createPanner();
    node.panningModel = 'equalpower';
    node.rolloffFactor = 0;
    if (node.positionX) {
      node.positionX.value = position.x;
      node.positionY.value = position.y;
      node.positionZ.value = position.z;
    } else {
      node.setPosition(position.x, position.y, position.z);
    }
    return node;
  }
}
