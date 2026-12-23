/**
 * Packed static spatial index for the graph (GX8).
 *
 * A static Hilbert-packed R-tree held in ONE ArrayBuffer, so a Web Worker can build it and hand it to the
 * main thread with postMessage(buffer, [buffer]) at no copy cost. The layout and query API follow Flatbush
 * (8-byte header, Float64 boxes, Uint32 indices; add / finish / search / neighbors / from), so an index
 * built here reads the same way as a Flatbush index and the library can replace it later without callers
 * changing. Items are the graph's tracks; boxes are their positions (a point is a zero-size box).
 */

const MAGIC = 0xfb;
const VERSION = 3;
/** Flatbush array-type code for Float64Array, kept so the header matches Flatbush's. */
const FLOAT64_TYPE = 8;
const HEADER_BYTES = 8;
const DEFAULT_NODE_SIZE = 16;
const HILBERT_MAX = (1 << 16) - 1;

export type IndexFilter = (index: number) => boolean;

export class PackedSpatialIndex {
  readonly numItems: number;
  readonly nodeSize: number;
  /** The whole index; transfer it with postMessage(data, [data]). */
  readonly data: ArrayBuffer;
  minX = Infinity;
  minY = Infinity;
  maxX = -Infinity;
  maxY = -Infinity;

  private readonly boxes: Float64Array;
  private readonly indices: Uint32Array;
  private readonly levelBounds: number[];
  private pos = 0;

  /** Reads an index that was built elsewhere (for example in the worker) from its buffer. */
  static from(data: ArrayBuffer): PackedSpatialIndex {
    if (!data || typeof data.byteLength !== 'number' || data.byteLength < HEADER_BYTES) {
      throw new Error('This is not a packed spatial index: the buffer is missing or too short');
    }
    const [magic, versionAndType] = new Uint8Array(data, 0, 2);
    if (magic !== MAGIC) throw new Error('This is not a packed spatial index: the header does not match');
    if (versionAndType >> 4 !== VERSION) {
      throw new Error(`This packed spatial index has version ${versionAndType >> 4}; version ${VERSION} is expected`);
    }
    const [nodeSize] = new Uint16Array(data, 2, 1);
    const [numItems] = new Uint32Array(data, 4, 1);
    return new PackedSpatialIndex(numItems, nodeSize, data);
  }

  constructor(numItems: number, nodeSize: number = DEFAULT_NODE_SIZE, data?: ArrayBuffer) {
    if (!Number.isInteger(numItems) || numItems <= 0) {
      throw new Error(`A packed spatial index needs at least one item, not ${numItems}`);
    }
    this.numItems = numItems;
    this.nodeSize = Math.min(Math.max(Math.floor(nodeSize), 2), 65535);

    let n = numItems;
    let numNodes = n;
    this.levelBounds = [n * 4];
    do {
      n = Math.ceil(n / this.nodeSize);
      numNodes += n;
      this.levelBounds.push(numNodes * 4);
    } while (n !== 1);

    const boxBytes = numNodes * 4 * Float64Array.BYTES_PER_ELEMENT;
    const byteLength = HEADER_BYTES + boxBytes + numNodes * Uint32Array.BYTES_PER_ELEMENT;

    if (data) {
      if (data.byteLength !== byteLength) {
        throw new Error(`This packed spatial index is ${data.byteLength} bytes; ${byteLength} are expected for ${numItems} items`);
      }
      this.data = data;
      this.boxes = new Float64Array(data, HEADER_BYTES, numNodes * 4);
      this.indices = new Uint32Array(data, HEADER_BYTES + boxBytes, numNodes);
      this.pos = numNodes * 4;
      this.minX = this.boxes[this.pos - 4];
      this.minY = this.boxes[this.pos - 3];
      this.maxX = this.boxes[this.pos - 2];
      this.maxY = this.boxes[this.pos - 1];
    } else {
      this.data = new ArrayBuffer(byteLength);
      this.boxes = new Float64Array(this.data, HEADER_BYTES, numNodes * 4);
      this.indices = new Uint32Array(this.data, HEADER_BYTES + boxBytes, numNodes);
      new Uint8Array(this.data, 0, 2).set([MAGIC, (VERSION << 4) + FLOAT64_TYPE]);
      new Uint16Array(this.data, 2, 1)[0] = this.nodeSize;
      new Uint32Array(this.data, 4, 1)[0] = numItems;
    }
  }

  /** Adds one item's box and returns its index (0, 1, 2 ... in the order added). */
  add(minX: number, minY: number, maxX: number = minX, maxY: number = minY): number {
    const index = this.pos >> 2;
    if (index >= this.numItems) throw new Error(`This index was made for ${this.numItems} items; no more can be added`);
    this.indices[index] = index;
    this.boxes[this.pos++] = minX;
    this.boxes[this.pos++] = minY;
    this.boxes[this.pos++] = maxX;
    this.boxes[this.pos++] = maxY;
    if (minX < this.minX) this.minX = minX;
    if (minY < this.minY) this.minY = minY;
    if (maxX > this.maxX) this.maxX = maxX;
    if (maxY > this.maxY) this.maxY = maxY;
    return index;
  }

  /** Sorts the items along a Hilbert curve and builds the tree levels above them. */
  finish(): void {
    if (this.pos >> 2 !== this.numItems) {
      throw new Error(`${this.pos >> 2} items were added; this index was made for ${this.numItems}`);
    }
    const boxes = this.boxes;

    if (this.numItems <= this.nodeSize) {
      boxes[this.pos++] = this.minX;
      boxes[this.pos++] = this.minY;
      boxes[this.pos++] = this.maxX;
      boxes[this.pos++] = this.maxY;
      return;
    }

    const width = this.maxX - this.minX || 1;
    const height = this.maxY - this.minY || 1;
    const hilbertValues = new Uint32Array(this.numItems);
    for (let i = 0, pos = 0; i < this.numItems; i++) {
      const minX = boxes[pos++];
      const minY = boxes[pos++];
      const maxX = boxes[pos++];
      const maxY = boxes[pos++];
      const x = Math.floor((HILBERT_MAX * ((minX + maxX) / 2 - this.minX)) / width);
      const y = Math.floor((HILBERT_MAX * ((minY + maxY) / 2 - this.minY)) / height);
      hilbertValues[i] = hilbert(x, y);
    }
    sort(hilbertValues, boxes, this.indices, 0, this.numItems - 1, this.nodeSize);

    for (let i = 0, pos = 0; i < this.levelBounds.length - 1; i++) {
      const end = this.levelBounds[i];
      while (pos < end) {
        const nodeIndex = pos;
        let nodeMinX = Infinity;
        let nodeMinY = Infinity;
        let nodeMaxX = -Infinity;
        let nodeMaxY = -Infinity;
        for (let j = 0; j < this.nodeSize && pos < end; j++) {
          nodeMinX = Math.min(nodeMinX, boxes[pos++]);
          nodeMinY = Math.min(nodeMinY, boxes[pos++]);
          nodeMaxX = Math.max(nodeMaxX, boxes[pos++]);
          nodeMaxY = Math.max(nodeMaxY, boxes[pos++]);
        }
        this.indices[this.pos >> 2] = nodeIndex;
        boxes[this.pos++] = nodeMinX;
        boxes[this.pos++] = nodeMinY;
        boxes[this.pos++] = nodeMaxX;
        boxes[this.pos++] = nodeMaxY;
      }
    }
  }

  /** Indices of every item whose box meets the query box (for example the visible viewport). */
  search(minX: number, minY: number, maxX: number, maxY: number, filter?: IndexFilter): number[] {
    this.assertFinished();
    const boxes = this.boxes;
    const results: number[] = [];
    const queue: number[] = [];
    let nodeIndex: number | undefined = boxes.length - 4;

    while (nodeIndex !== undefined) {
      const end = Math.min(nodeIndex + this.nodeSize * 4, upperBound(nodeIndex, this.levelBounds));
      for (let pos = nodeIndex; pos < end; pos += 4) {
        if (maxX < boxes[pos] || maxY < boxes[pos + 1] || minX > boxes[pos + 2] || minY > boxes[pos + 3]) continue;
        const index = this.indices[pos >> 2];
        if (nodeIndex >= this.numItems * 4) queue.push(index);
        else if (!filter || filter(index)) results.push(index);
      }
      nodeIndex = queue.pop();
    }
    return results;
  }

  /** Indices of the items nearest to (x, y), closest first, up to maxResults and within maxDistance. */
  neighbors(
    x: number,
    y: number,
    maxResults: number = Infinity,
    maxDistance: number = Infinity,
    filter?: IndexFilter,
  ): number[] {
    this.assertFinished();
    const boxes = this.boxes;
    const results: number[] = [];
    if (maxResults <= 0) return results;
    const queue = new MinQueue();
    const maxDistSquared = maxDistance * maxDistance;
    let nodeIndex: number | undefined = boxes.length - 4;

    search: while (nodeIndex !== undefined) {
      const end = Math.min(nodeIndex + this.nodeSize * 4, upperBound(nodeIndex, this.levelBounds));
      for (let pos = nodeIndex; pos < end; pos += 4) {
        const index = this.indices[pos >> 2];
        const dx = axisDistance(x, boxes[pos], boxes[pos + 2]);
        const dy = axisDistance(y, boxes[pos + 1], boxes[pos + 3]);
        const dist = dx * dx + dy * dy;
        if (dist > maxDistSquared) continue;
        if (nodeIndex >= this.numItems * 4) queue.push(index * 2, dist);
        else if (!filter || filter(index)) queue.push(index * 2 + 1, dist);
      }
      while (queue.length > 0 && queue.peekId() % 2 === 1) {
        if (queue.peekValue() > maxDistSquared) break search;
        results.push((queue.pop() - 1) / 2);
        if (results.length >= maxResults) break search;
      }
      nodeIndex = queue.length > 0 ? queue.pop() / 2 : undefined;
    }
    return results;
  }

  private assertFinished(): void {
    if (this.pos !== this.boxes.length) throw new Error('The index is not built yet: call finish() first');
  }
}

/** Packs track positions as [x0, y0, x1, y1, ...]; tracks without a finite position are left out. */
export function packPositions(nodes: ReadonlyArray<{ id: string; x?: number; y?: number }>): {
  ids: string[];
  points: Float64Array;
} {
  const ids: string[] = [];
  const coords: number[] = [];
  for (const node of nodes) {
    if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) continue;
    ids.push(node.id);
    coords.push(node.x as number, node.y as number);
  }
  return { ids, points: Float64Array.from(coords) };
}

/** Builds an index of points given as [x0, y0, x1, y1, ...]; item i is the i-th point. */
export function indexPoints(points: ArrayLike<number>, nodeSize: number = DEFAULT_NODE_SIZE): PackedSpatialIndex {
  if (points.length % 2 !== 0) throw new Error('Points come in x, y pairs; the list has an odd length');
  const index = new PackedSpatialIndex(points.length / 2, nodeSize);
  for (let i = 0; i < points.length; i += 2) index.add(points[i], points[i + 1]);
  index.finish();
  return index;
}

export interface BuildIndexRequest {
  id: number;
  points: Float64Array;
  nodeSize?: number;
}

export type BuildIndexReply = { id: number; buffer: ArrayBuffer } | { id: number; error: string };

/** The worker's job, kept here so it can be tested without a Worker: build, then name the buffer to transfer. */
export function handleBuildRequest(request: BuildIndexRequest): { reply: BuildIndexReply; transfer: ArrayBuffer[] } {
  try {
    const index = indexPoints(request.points, request.nodeSize);
    return { reply: { id: request.id, buffer: index.data }, transfer: [index.data] };
  } catch (error) {
    return {
      reply: { id: request.id, error: error instanceof Error ? error.message : 'The spatial index could not be built' },
      transfer: [],
    };
  }
}

let nextRequestId = 1;

/**
 * Builds the index in graphIndex.worker.ts and receives it back as a transferred buffer.
 * The points buffer is transferred to the worker too, so the caller must not read it afterwards.
 * Without Worker support (tests, old browsers) it builds on this thread instead.
 */
export function buildIndexOffThread(points: Float64Array, nodeSize: number = DEFAULT_NODE_SIZE): Promise<PackedSpatialIndex> {
  if (typeof Worker === 'undefined') return Promise.resolve(indexPoints(points, nodeSize));
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('../workers/graphIndex.worker.ts', import.meta.url), { type: 'module' });
    const id = nextRequestId++;
    const finish = () => worker.terminate();
    worker.onmessage = (event: MessageEvent<BuildIndexReply>) => {
      if (event.data.id !== id) return;
      finish();
      if ('error' in event.data) reject(new Error(event.data.error));
      else resolve(PackedSpatialIndex.from(event.data.buffer));
    };
    worker.onerror = (event) => {
      finish();
      reject(new Error(event.message || 'The spatial index worker stopped'));
    };
    const request: BuildIndexRequest = { id, points, nodeSize };
    worker.postMessage(request, [points.buffer]);
  });
}

function axisDistance(k: number, min: number, max: number): number {
  return k < min ? min - k : k <= max ? 0 : k - max;
}

function upperBound(value: number, arr: number[]): number {
  let i = 0;
  let j = arr.length - 1;
  while (i < j) {
    const m = (i + j) >> 1;
    if (arr[m] > value) j = m;
    else i = m + 1;
  }
  return arr[i];
}

function sort(values: Uint32Array, boxes: Float64Array, indices: Uint32Array, left: number, right: number, nodeSize: number): void {
  if (Math.floor(left / nodeSize) >= Math.floor(right / nodeSize)) return;
  const start = values[left];
  const mid = values[(left + right) >> 1];
  const end = values[right];
  let pivot = end;
  const x = Math.max(start, mid);
  if (end > x) pivot = x;
  else if (x === start) pivot = Math.max(mid, end);
  else if (x === mid) pivot = Math.max(start, end);

  let i = left - 1;
  let j = right + 1;
  while (true) {
    do i++; while (values[i] < pivot);
    do j--; while (values[j] > pivot);
    if (i >= j) break;
    swap(values, boxes, indices, i, j);
  }
  sort(values, boxes, indices, left, j, nodeSize);
  sort(values, boxes, indices, j + 1, right, nodeSize);
}

function swap(values: Uint32Array, boxes: Float64Array, indices: Uint32Array, i: number, j: number): void {
  const value = values[i];
  values[i] = values[j];
  values[j] = value;
  const k = 4 * i;
  const m = 4 * j;
  for (let c = 0; c < 4; c++) {
    const box = boxes[k + c];
    boxes[k + c] = boxes[m + c];
    boxes[m + c] = box;
  }
  const index = indices[i];
  indices[i] = indices[j];
  indices[j] = index;
}

/** Position of (x, y) along a 16-bit Hilbert curve (the same curve Flatbush uses). */
function hilbert(x: number, y: number): number {
  let a = x ^ y;
  let b = 0xffff ^ a;
  let c = 0xffff ^ (x | y);
  let d = x & (y ^ 0xffff);

  let A = a | (b >> 1);
  let B = (a >> 1) ^ a;
  let C = (c >> 1) ^ (b & (d >> 1)) ^ c;
  let D = (a & (c >> 1)) ^ (d >> 1) ^ d;

  a = A; b = B; c = C; d = D;
  A = (a & (a >> 2)) ^ (b & (b >> 2));
  B = (a & (b >> 2)) ^ (b & ((a ^ b) >> 2));
  C ^= (a & (c >> 2)) ^ (b & (d >> 2));
  D ^= (b & (c >> 2)) ^ ((a ^ b) & (d >> 2));

  a = A; b = B; c = C; d = D;
  A = (a & (a >> 4)) ^ (b & (b >> 4));
  B = (a & (b >> 4)) ^ (b & ((a ^ b) >> 4));
  C ^= (a & (c >> 4)) ^ (b & (d >> 4));
  D ^= (b & (c >> 4)) ^ ((a ^ b) & (d >> 4));

  a = A; b = B; c = C; d = D;
  C ^= (a & (c >> 8)) ^ (b & (d >> 8));
  D ^= (b & (c >> 8)) ^ ((a ^ b) & (d >> 8));

  a = C ^ (C >> 1);
  b = D ^ (D >> 1);

  let i0 = x ^ y;
  let i1 = b | (0xffff ^ (i0 | a));

  i0 = (i0 | (i0 << 8)) & 0x00ff00ff;
  i0 = (i0 | (i0 << 4)) & 0x0f0f0f0f;
  i0 = (i0 | (i0 << 2)) & 0x33333333;
  i0 = (i0 | (i0 << 1)) & 0x55555555;

  i1 = (i1 | (i1 << 8)) & 0x00ff00ff;
  i1 = (i1 | (i1 << 4)) & 0x0f0f0f0f;
  i1 = (i1 | (i1 << 2)) & 0x33333333;
  i1 = (i1 | (i1 << 1)) & 0x55555555;

  return ((i1 << 1) | i0) >>> 0;
}

/** Binary min-heap of (id, value) pairs, smallest value first. */
class MinQueue {
  private ids: number[] = [];
  private values: number[] = [];
  length = 0;

  push(id: number, value: number): void {
    let pos = this.length++;
    while (pos > 0) {
      const parent = (pos - 1) >> 1;
      const parentValue = this.values[parent];
      if (value >= parentValue) break;
      this.ids[pos] = this.ids[parent];
      this.values[pos] = parentValue;
      pos = parent;
    }
    this.ids[pos] = id;
    this.values[pos] = value;
  }

  pop(): number {
    const top = this.ids[0];
    this.length--;
    if (this.length > 0) {
      const id = this.ids[this.length];
      const value = this.values[this.length];
      let pos = 0;
      const half = this.length >> 1;
      while (pos < half) {
        let left = (pos << 1) + 1;
        const right = left + 1;
        if (right < this.length && this.values[right] < this.values[left]) left = right;
        if (this.values[left] >= value) break;
        this.ids[pos] = this.ids[left];
        this.values[pos] = this.values[left];
        pos = left;
      }
      this.ids[pos] = id;
      this.values[pos] = value;
    }
    return top;
  }

  peekId(): number {
    return this.ids[0];
  }

  peekValue(): number {
    return this.values[0];
  }
}
