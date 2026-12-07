// Offsets from the valley centre. Each trail splits from the main road and rejoins it.
const tracks = {
  1: { start: -212, end: -292, offset: 12, width: 2.2 },
  2: { start: -94, end: -185, offset: -10, width: 2.0 },
  3: { start: -150, end: -229, offset: -11, width: 1.8 },
  5: { start: -120, end: -260, offset: 20, width: 3.9 },
  11: { start: -88, end: -166, offset: -10, width: 2.1 },
};

export function chapterTrack(part, z) {
  const track = tracks[part];
  if (!track || z >= track.start || z <= track.end) return null;
  const t = (track.start - z) / (track.start - track.end);
  return { offset: track.offset * Math.sin(Math.PI * t) ** 2, width: track.width };
}
