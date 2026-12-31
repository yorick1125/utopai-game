// JUNGLE GAMES - WHAT PLAYS WHERE (Notion 2026-12-25). This is the only file to touch to change the music.
// Names = files in this folder (music/<name>.mp3). The FIRST name of a list is the theme: it always plays first.
// To add your own song: drop the mp3 here, add ['file_name', 'Title', BPM] to ALL in beats.js, then name it below.
// NO MUSIC (the designer 2026-12-25) until he picks copyright-free tracks: on = false keeps every song silent and never loads a file.
window.JUNGLE_MUSIC = {
  on: false,
  volume: 0.5,
  menu: ['still_floating_menu'],
  match: ['still_floating', 'night_vines', 'flute_season', 'mango_plug', 'pie_neuf_drill', 'golden_hour'],
};
