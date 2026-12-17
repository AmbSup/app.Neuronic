// Lucide-Icon-Geometrie (nur die SVG-Knoten, keine React-Komponenten),
// damit Satori/next/og sie als reines <svg> rendern kann.

import { __iconNode as Users } from "lucide-react/dist/esm/icons/users.js";
import { __iconNode as Sparkles } from "lucide-react/dist/esm/icons/sparkles.js";
import { __iconNode as Scale } from "lucide-react/dist/esm/icons/scale.js";
import { __iconNode as Bot } from "lucide-react/dist/esm/icons/bot.js";
import { __iconNode as GraduationCap } from "lucide-react/dist/esm/icons/graduation-cap.js";
import { __iconNode as Building2 } from "lucide-react/dist/esm/icons/building-2.js";
import { __iconNode as Rocket } from "lucide-react/dist/esm/icons/rocket.js";
import { __iconNode as Tag } from "lucide-react/dist/esm/icons/tag.js";
import { __iconNode as UserSearch } from "lucide-react/dist/esm/icons/user-search.js";
import { __iconNode as PhoneCall } from "lucide-react/dist/esm/icons/phone-call.js";
import { __iconNode as Clapperboard } from "lucide-react/dist/esm/icons/clapperboard.js";
import { __iconNode as BookOpenText } from "lucide-react/dist/esm/icons/book-open-text.js";
import { __iconNode as Newspaper } from "lucide-react/dist/esm/icons/newspaper.js";
import { __iconNode as Lightbulb } from "lucide-react/dist/esm/icons/lightbulb.js";
import { __iconNode as BrainCircuit } from "lucide-react/dist/esm/icons/brain-circuit.js";
import { __iconNode as ScanSearch } from "lucide-react/dist/esm/icons/scan-search.js";
import { __iconNode as LayoutGrid } from "lucide-react/dist/esm/icons/layout-grid.js";
import { __iconNode as Film } from "lucide-react/dist/esm/icons/film.js";
import { __iconNode as PartyPopper } from "lucide-react/dist/esm/icons/party-popper.js";
import { __iconNode as Megaphone } from "lucide-react/dist/esm/icons/megaphone.js";
import { __iconNode as ShieldCheck } from "lucide-react/dist/esm/icons/shield-check.js";
import { __iconNode as FileText } from "lucide-react/dist/esm/icons/file-text.js";
import { __iconNode as LogIn } from "lucide-react/dist/esm/icons/log-in.js";
import { __iconNode as UserPlus } from "lucide-react/dist/esm/icons/user-plus.js";
import { __iconNode as BriefcaseBusiness } from "lucide-react/dist/esm/icons/briefcase-business.js";
import { __iconNode as Network } from "lucide-react/dist/esm/icons/network.js";

export type IconNode = [string, Record<string, string>][];

export const icons = {
  Users: Users as IconNode,
  Sparkles: Sparkles as IconNode,
  Scale: Scale as IconNode,
  Bot: Bot as IconNode,
  GraduationCap: GraduationCap as IconNode,
  Building2: Building2 as IconNode,
  Rocket: Rocket as IconNode,
  Tag: Tag as IconNode,
  UserSearch: UserSearch as IconNode,
  PhoneCall: PhoneCall as IconNode,
  Clapperboard: Clapperboard as IconNode,
  BookOpenText: BookOpenText as IconNode,
  Newspaper: Newspaper as IconNode,
  Lightbulb: Lightbulb as IconNode,
  BrainCircuit: BrainCircuit as IconNode,
  ScanSearch: ScanSearch as IconNode,
  LayoutGrid: LayoutGrid as IconNode,
  Film: Film as IconNode,
  PartyPopper: PartyPopper as IconNode,
  Megaphone: Megaphone as IconNode,
  ShieldCheck: ShieldCheck as IconNode,
  FileText: FileText as IconNode,
  LogIn: LogIn as IconNode,
  UserPlus: UserPlus as IconNode,
  BriefcaseBusiness: BriefcaseBusiness as IconNode,
  Network: Network as IconNode,
};

export type IconName = keyof typeof icons;
