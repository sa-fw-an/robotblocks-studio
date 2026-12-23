\version "2.24.0"

\header {
  title = "A pickup"
  tagline = "Made with RobotBlocks Studio"
}

partOne = {
  \key c \major
  \time 3/4
  \partial 1*1/4
  \tempo 4 = 90
  g4 |
  c'2 e'4 |
  d'4 c'4 b4 |
  c'2 |
  \bar "|."
}

\score {
  <<
    \new Staff \with { instrumentName = "Pickup" } { \clef "treble" \partOne }
  >>
  \layout { }
  \midi { }
}
