'use strict';
/* The word of the day: one starting word for each day of the year, in calendar order (1 January first, 29 February
 * at position 60 so leap years work, 31 December last). A date gets the same word every year.
 * This list is frozen on purpose: don't reorder or edit it, or the words move to different days. */
const DAILY_WORDS = (
  'bud ken fox cad gel gem opt arm hen dew get got ' +
  'jam pee woo rum err lip ode fry sub pad thy oak ' +
  'eve men kin par toy pep elf pay orb die fly nut ' +
  'man she law mad off fed rat hot had dug rub rig ' +
  'can flu bee run did tea elk lid hip old set are ' +
  'rep ark oil try rap apt tar pit bus duo sap new ' +
  'ice cub cam see own son zen vie owe art sea lat ' +
  'add lay nor ire mat hit tag hid gig cue age spy ' +
  'tan gun lag buy pet awe lab key rag cow fit ace ' +
  'ski her fat but lap ape lug wax pig jay tap bib ' +
  'moo end you gym now toe hat bad bay hem urn say ' +
  'day tin met out zoo bro jet tab bin pal guy sum ' +
  'leg hum ear rue rot bob imp cop led one ink dip ' +
  'rib rev ups fee too sad sin gas far six put zip ' +
  'van our den roe few him elm cab its beg his bed ' +
  'boy con hay ore pop pub bio pod eye hop dub yen ' +
  'bug gin rob way due vat box has fog web bye bra ' +
  'bag why pie cot dab mop pot win doc ate nib row ' +
  'bow may cry fix jaw gut wan dad jug raw hug tub ' +
  'who let axe don big peg fun rad fir mum lob soy ' +
  'ran ref mud arc hut map the yes boa aim fin cod ' +
  'how ion mug any ray gum bid ask fig hub lot hey ' +
  'pen boo aid ant act yea fan ban nip air for car ' +
  'sip nap pea lad cap mix pin cat tie ton ram dig ' +
  'joy use ago aye dim dam low paw sue dry ash wow ' +
  'dot ego ale job shy tip pat gag doe cup yet bet ' +
  'sit war ham lie hog mob jar dog nod bat rip lax ' +
  'was bit cut two dye rod saw app lit kit all rug ' +
  'wig inn tee rye won not pan eat tow spa tax red ' +
  'hex wit sky rid ten kid era fur mid ill wet amp ' +
  'gap and rim bar odd owl'
).split(' ');
