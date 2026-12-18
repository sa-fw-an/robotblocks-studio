\version "2.24.0"

\header {
  title = "Key, meter and tempo changes"
  tagline = "Made with RobotBlocks Studio"
}

partOne = {
  \key c \major
  \time 4/4
  \tempo 4 = 90
  c'4 d'4 e'4 f'4 |
  \key d \major \tempo 4 = 120 fis'2 a'4 \tempo 4 = 60 b'4 |
  \time 3/4 g'4 fis'4 e'4 |
  d'2. |
  \bar "|."
}

\score {
  <<
    \new Staff \with { instrumentName = "Changes" } { \clef "treble" \partOne }
  >>
  \layout { }
  \midi { }
}
