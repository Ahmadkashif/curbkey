import { board } from "@/product/desk";
import { api } from "@/server/api";
export const GET = api(({ ws }) => ({ meters: board(ws).meters.map((x) => ({ id: x.m.id, number: x.m.number, name: x.m.name, service: x.m.service, box: x.box, kind: x.kind, says: x.says, cost: x.cost })) }));
