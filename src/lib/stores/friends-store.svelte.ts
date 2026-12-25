import { readLocalJson, writeLocalJson } from "@lib/locStorage";
import type { GroupRef } from "@lib/planner/group-view";
import { groupAction, GroupRequestError } from "@lib/planner-groups-api";
import type { PlannerPlan } from "@lib/planner/types";
import { FRIENDS_LS_KEY } from "./store-types";

export type Membership = {
  code: string;
  groupName: string;
  termId: number;
  name: string;
  planId: string;
  showClasses: boolean;
};

const DEBOUNCE_MS = 2000;

/** The groups this browser joined, the secret that proves it, and the plan each one gets. */
export class FriendsStore {
  memberships = $state<Membership[]>([]);
  /** Group on screen; null is the page that starts one. */
  openCode = $state<string | null>(null);
  myName = $state("");
  /** Codes whose last publish failed and will retry when the browser is online again. */
  failed = $state<string[]>([]);
  token = "";
  private sent = new Map<string, string>();
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private getPlans: () => PlannerPlan[],
    private showScreen: () => void,
  ) {}

  init = () => {
    const saved = readLocalJson<Partial<FriendsStore>>(FRIENDS_LS_KEY, {});
    this.memberships = saved.memberships ?? [];
    this.myName = saved.myName ?? "";
    // One secret per browser, so rejoining from a new link updates the same row.
    this.token = saved.token ?? crypto.randomUUID().replaceAll("-", "");
  };

  open = (code: string | null) => {
    this.openCode = code;
    this.showScreen();
  };

  get = (code: string) => this.memberships.find((m) => m.code === code);

  add = (membership: Membership) => {
    this.myName = membership.name;
    this.memberships = [
      ...this.memberships.filter((m) => m.code !== membership.code),
      membership,
    ];
    this.save();
  };

  remove = (code: string) => {
    this.memberships = this.memberships.filter((m) => m.code !== code);
    this.sent.delete(code);
    this.save();
  };

  /** Which plan a membership shares, falling back to the term's first plan. */
  planFor = (m: Membership) => {
    const plans = this.getPlans();
    return (
      plans.find((p) => p.id === m.planId) ??
      plans.find((p) => p.termId === m.termId)
    );
  };

  /** Send changed plans to their groups once edits pause. */
  publishSoon = () => {
    if (this.memberships.length === 0) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(this.publishAll, DEBOUNCE_MS);
  };

  publishAll = async () => {
    for (const m of this.memberships) {
      const plan = this.planFor(m);
      if (!plan) continue;
      const refs = planRefs(plan);
      const key = JSON.stringify(refs);
      if (this.sent.get(m.code) === key) continue;
      try {
        await groupAction("publish", m.code, { token: this.token, refs });
        this.sent.set(m.code, key);
        this.failed = this.failed.filter((code) => code !== m.code);
      } catch (error) {
        // 4xx (term over, removed, link reset) won't succeed on a retry.
        if (error instanceof GroupRequestError && error.status < 429) {
          this.sent.set(m.code, key);
        } else if (!this.failed.includes(m.code)) this.failed.push(m.code);
      }
    }
  };

  private save() {
    writeLocalJson(FRIENDS_LS_KEY, {
      token: this.token,
      myName: this.myName,
      memberships: this.memberships,
    });
  }
}

export const planRefs = (plan: PlannerPlan | null | undefined): GroupRef[] =>
  (plan?.sections ?? []).map((s) => [s.courseCode, s.section, s.type]);
