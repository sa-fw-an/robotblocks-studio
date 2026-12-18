\version "2.24.0"

\header {
  title = "Drum groove with a melody"
  tagline = "Made with RobotBlocks Studio"
}

partOne = \drummode {
  \time 4/4
  \tempo 4 = 90
  <bassdrum hihat>4 hihat8 r8 handclap4 snare4 |
  <bassdrum hihat>4 hihat8 r8 handclap4 snare4 |
  lowfloortom4 |
  \bar "|."
}

partTwo = \drummode {
  \time 4/4
  r4 r8 hiwoodblock8^\markup \small "pink noise" r2 |
  r4 r8 hiwoodblock8 r2 |
  r4 |
  \bar "|."
}

partThree = {
  \key c \major
  \time 4/4
  c'2 g'2 |
  c'2 g'2 |
  c''4 |
  \bar "|."
}

\score {
  <<
    \new DrumStaff \with { drumStyleTable = #(alist->hash-table '((bassdrum default #f -3) (hihat cross #f 5) (handclap cross #f 1) (snare default #f 1) (lowfloortom default #f -1))) } \partOne
    \new DrumStaff \with { drumStyleTable = #(alist->hash-table '((hiwoodblock default #f 0))) \override StaffSymbol.line-count = #1 } \partTwo
    \new Staff { \clef "treble" \partThree }
  >>
  \layout { }
  \midi { }
}
