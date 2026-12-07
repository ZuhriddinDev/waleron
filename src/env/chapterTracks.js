// Offsets from the valley centre. Each trail splits from the main road as a wide flanking route and rejoins it.
const tracks = {
  1: { start: -185, end: -305, offset: 15.5, width: 3.4 },
  2: { start: -75, end: -245, offset: -14.5, width: 3.2 },
  3: { start: -120, end: -238, offset: -14.0, width: 3.0 },
  5: { start: -95, end: -275, offset: 18.0, width: 4.5 },
  7: { start: -40, end: -195, offset: -13.5, width: 3.4 },
  9: { start: -20, end: -155, offset: 13.0, width: 3.2 },
  11: { start: -45, end: -245, offset: -15.5, width: 3.6 },
  12: { start: -165, end: -235, offset: 13.5, width: 3.2 },
};

export function chapterTrack(part, z) {
  const track = tracks[part];
  if (!track || z >= track.start || z <= track.end) return null;
  const t = (track.start - z) / (track.start - track.end);
  return { offset: track.offset * Math.sin(Math.PI * t) ** 2, width: track.width };
}
