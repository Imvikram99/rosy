import type {
  AssignItemInput,
  ConversationItemDetail,
  InboxListFilters,
  ManualTakeoverInput,
  TransitionStatusInput,
} from "./types";

export interface WorkflowItemRepository {
  listItems(workspaceId: string, filters?: InboxListFilters): Promise<ConversationItemDetail["item"][]>;
  getItemById(workspaceId: string, conversationItemId: string): Promise<ConversationItemDetail | null>;
  assignItem(workspaceId: string, input: AssignItemInput): Promise<ConversationItemDetail>;
  manualTakeover(workspaceId: string, input: ManualTakeoverInput): Promise<ConversationItemDetail>;
  transitionStatus(workspaceId: string, input: TransitionStatusInput): Promise<ConversationItemDetail>;
}
