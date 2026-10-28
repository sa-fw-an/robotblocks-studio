\version "2.24.0"

\header {
  title = "A pickup"
  tagline = "Made with RobotBlocks Studio"
}

partOne = {
  \clef "treble"
  \key c \major
  \time 3/4
  \partial 4
  \tempo 4 = 90
  g4 |
  c'2 e'4 |
  d'4 c'4 b4 |
  c'2 |
  \bar "|."
}

\score {
  <<
    \new Staff \with { instrumentName = "Pickup" } \partOne
  >>
  \layout { }
  \midi { }
}
