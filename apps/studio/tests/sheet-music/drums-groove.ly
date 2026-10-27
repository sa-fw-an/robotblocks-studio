\version "2.24.0"

\header {
  title = "Drum groove with a melody"
  tagline = "Made with RobotBlocks Studio"
}

partOne = \drummode {
  \time 4/4
  \tempo 4 = 90
  <bd hh>4 hh8 hh8 hc4 sn4 |
  <bd hh>4 hh8 hh8 hc4 sn4 |
  tomfl4 |
  \bar "|."
}

partTwo = {
  \clef "treble"
  \key c \major
  \time 4/4
  c'2 g'2 |
  c'2 g'2 |
  c''4 |
  \bar "|."
}

\score {
  <<
    \new DrumStaff \partOne
    \new Staff \partTwo
  >>
  \layout { }
  \midi { }
}
