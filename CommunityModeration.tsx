import React, { useState, useEffect } from "react";
import { 
  CommunityReport, 
  CommunityUserRecord, 
  PublicPianoListing, 
  CommunityRole,
  CommunityListingEditableFields
} from "../types";
import { 
  fetchCommunityReports, 
  dismissCommunityReport, 
  removeCommunityListingAdmin, 
  fetchCommunityUserRecords, 
  setCommunityUserRoleAndBlock,
  updateCommunityListingAdmin,
  applyReportSuggestion,
  OPERATOR_EMAIL
} from "../firebaseService";
import { 
  ShieldCheck, 
  ShieldAlert, 
  Trash2, 
  CheckCircle2, 
  UserX, 
  UserCheck, 
  Crown, 
  UserCog, 
  Search, 
  RefreshCw, 
  Loader2, 
  AlertTriangle, 
  MapPin, 
  FileText, 
  Users, 
  Flag,
  Pencil,
  X,
  ArrowRight,
  Copy
} from "lucide-react";

interface CommunityModerationProps {
  userRole: CommunityRole;
  listings: PublicPianoListing[];
  onRefreshListings: () => void;
  onFocusPianoOnMap: (pianoId: string) => void;
}

export const CommunityModeration: React.FC<CommunityModerationProps> = ({
  userRole,
  listings,
  onRefreshListings,
  onFocusPianoOnMap
}) => {
  const isOperator = userRole === "operator";
  const [activeTab, setActiveTab] = useState<"reports" | "users" | "listings">("reports");

  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [userRecords, setUserRecords] = useState<CommunityUserRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const fetchedReports = await fetchCommunityReports();
      setReports(fetchedReports);

      if (isOperator) {
        const fetchedUsers = await fetchCommunityUserRecords();
        setUserRecords(fetchedUsers);
      }
    } catch (e: any) {
      console.error("Error loading moderation data:", e);
      setError(e.message || "Failed to load moderation records.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [userRole]);

  const handleDismissReport = async (reportId?: string) => {
    if (!reportId) return;
    try {
      await dismissCommunityReport(reportId);
      setReports((prev) => prev.filter((r) => r.id !== reportId));
      showActionMsg("Report dismissed.");
    } catch (e: any) {
      alert("Failed to dismiss report: " + e.message);
    }
  };

  const handleRemovePin = async (pianoId: string, reportId?: string) => {
    if (!confirm("Are you sure you want to remove this piano pin from the Community Map?")) return;
    try {
      await removeCommunityListingAdmin(pianoId);
      if (reportId) {
        setReports((prev) => prev.filter((r) => r.pianoId !== pianoId));
      }
      onRefreshListings();
      loadData();
      showActionMsg("Piano pin removed from Community Map.");
    } catch (e: any) {
      alert("Failed to remove piano pin: " + e.message);
    }
  };

  const handleToggleBlockUser = async (user: CommunityUserRecord) => {
    if (user.email?.toLowerCase() === OPERATOR_EMAIL) {
      alert("Cannot block the primary map operator.");
      return;
    }
    const newBlockedState = !user.isBlocked;
    const actionText = newBlockedState ? "block" : "unblock";
    if (!confirm(`Are you sure you want to ${actionText} user ${user.username || user.uid}?`)) return;

    try {
      await setCommunityUserRoleAndBlock(
        user.uid,
        user.role,
        newBlockedState,
        user.username,
        user.email
      );
      setUserRecords((prev) =>
        prev.map((u) => (u.uid === user.uid ? { ...u, isBlocked: newBlockedState } : u))
      );
      showActionMsg(`User ${actionText}ed successfully.`);
    } catch (e: any) {
      alert(`Failed to ${actionText} user: ` + e.message);
    }
  };

  const handleToggleManagerRole = async (user: CommunityUserRecord) => {
    if (user.email?.toLowerCase() === OPERATOR_EMAIL) {
      alert("The primary map operator role cannot be modified.");
      return;
    }
    const newRole: CommunityRole = user.role === "manager" ? "user" : "manager";
    const actionText = newRole === "manager" ? "promote to Manager" : "demote to User";

    if (!confirm(`Are you sure you want to ${actionText} for ${user.username || user.uid}?`)) return;

    try {
      await setCommunityUserRoleAndBlock(
        user.uid,
        newRole,
        user.isBlocked || false,
        user.username,
        user.email
      );
      setUserRecords((prev) =>
        prev.map((u) => (u.uid === user.uid ? { ...u, role: newRole } : u))
      );
      showActionMsg(`User updated to ${newRole}.`);
    } catch (e: any) {
      alert(`Failed to update user role: ` + e.message);
    }
  };

  const showActionMsg = (msg: string) => {
    setActionMessage(msg);
    setTimeout(() => setActionMessage(null), 3500);
  };

  // --- Edit Listing modal (direct operator edit, or "Review & Apply" on a suggestion report) ---
  const [editingListing, setEditingListing] = useState<PublicPianoListing | null>(null);
  const [editingReport, setEditingReport] = useState<CommunityReport | null>(null);
  const [editForm, setEditForm] = useState<CommunityListingEditableFields>({});
  const [editSubmitting, setEditSubmitting] = useState(false);

  const openEditListing = (listing: PublicPianoListing, report?: CommunityReport) => {
    setEditingListing(listing);
    setEditingReport(report || null);
    setEditForm({
      brand: listing.brand,
      model: listing.model,
      type: listing.type,
      year: listing.year,
      condition: listing.condition,
      publicNote: listing.publicNote,
      locationLabel: listing.locationLabel,
      privacyLevel: listing.privacyLevel,
      // If opened from a suggestion, pre-fill with the proposed values on top of current ones
      ...(report?.proposedChanges || {}),
    });
  };

  const closeEditListing = () => {
    setEditingListing(null);
    setEditingReport(null);
    setEditForm({});
  };

  const handleSaveEditListing = async () => {
    if (!editingListing) return;
    setEditSubmitting(true);
    try {
      if (editingReport) {
        await applyReportSuggestion(editingReport, editForm);
        setReports((prev) => prev.filter((r) => r.id !== editingReport.id));
        showActionMsg("Suggestion applied and report resolved.");
      } else {
        await updateCommunityListingAdmin(editingListing.id, editForm);
        showActionMsg("Listing updated.");
      }
      onRefreshListings();
      closeEditListing();
    } catch (e: any) {
      alert("Failed to save changes: " + (e.message || e));
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleDismissSuggestion = async (report: CommunityReport) => {
    if (!report.id) return;
    if (!confirm("Discard this suggestion without applying it?")) return;
    try {
      await dismissCommunityReport(report.id);
      setReports((prev) => prev.filter((r) => r.id !== report.id));
      showActionMsg("Suggestion discarded.");
    } catch (e: any) {
      alert("Failed to discard suggestion: " + e.message);
    }
  };

  const filteredUsers = userRecords.filter((u) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      u.username?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.uid.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      {/* Moderation Header */}
      <div className="p-4 bg-gradient-to-r from-amber-500/10 via-neutral-900 to-neutral-950 border border-amber-500/20 rounded-2xl flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-amber-500/20 text-amber-400 rounded-xl border border-amber-500/30">
            {isOperator ? <ShieldCheck className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white">
                Community Map Moderation Console
              </h3>
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                isOperator 
                  ? "bg-amber-500/20 text-amber-400 border-amber-500/30" 
                  : "bg-blue-500/20 text-blue-400 border-blue-500/30"
              }`}>
                {isOperator ? "Map Operator" : "Map Manager"}
              </span>
            </div>
            <p className="text-xs text-neutral-400 mt-0.5">
              {isOperator 
                ? "Full control: manage reports, inspect uploaded users, block access, and manage staff roles." 
                : "Manager role: review flagged community listings, dismiss reports, and remove unsafe pins."}
            </p>
          </div>
        </div>

        <button
          onClick={loadData}
          disabled={isLoading}
          className="px-3 py-1.5 rounded-xl border border-neutral-800 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 text-xs flex items-center gap-1.5 transition-all cursor-pointer"
        >
          {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          <span>Refresh</span>
        </button>
      </div>

      {/* Temporary Toast Notification */}
      {actionMessage && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs rounded-xl flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}

      {error && (
        <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Moderation Sub-Tabs */}
      <div className="flex border-b border-neutral-800 gap-2">
        <button
          onClick={() => setActiveTab("reports")}
          className={`px-4 py-2 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
            activeTab === "reports"
              ? "border-amber-500 text-amber-500"
              : "border-transparent text-neutral-400 hover:text-neutral-200"
          }`}
        >
          <Flag className="w-3.5 h-3.5" />
          <span>Flagged Reports</span>
          <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-neutral-800 text-neutral-300">
            {reports.length}
          </span>
        </button>

        {isOperator && (
          <button
            onClick={() => setActiveTab("users")}
            className={`px-4 py-2 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeTab === "users"
                ? "border-amber-500 text-amber-500"
                : "border-transparent text-neutral-400 hover:text-neutral-200"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Community Users & Roles</span>
            <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-neutral-800 text-neutral-300">
              {userRecords.length}
            </span>
          </button>
        )}

        {isOperator && (
          <button
            onClick={() => setActiveTab("listings")}
            className={`px-4 py-2 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeTab === "listings"
                ? "border-amber-500 text-amber-500"
                : "border-transparent text-neutral-400 hover:text-neutral-200"
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>All Published Pins</span>
            <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-neutral-800 text-neutral-300">
              {listings.length}
            </span>
          </button>
        )}
      </div>

      {/* TAB 1: REPORTS QUEUE */}
      {activeTab === "reports" && (
        <div className="space-y-3">
          {isLoading && reports.length === 0 ? (
            <div className="py-12 text-center text-neutral-500 text-xs flex flex-col items-center gap-2">
              <Loader2 className="w-6 h-6 text-amber-500 animate-spin" />
              <span>Fetching reports queue...</span>
            </div>
          ) : reports.length === 0 ? (
            <div className="py-12 text-center text-neutral-500 text-xs border border-dashed border-neutral-800 rounded-2xl p-6">
              <CheckCircle2 className="w-8 h-8 text-emerald-500/50 mx-auto mb-2" />
              <p className="font-semibold text-neutral-300">No pending reports</p>
              <p className="text-[11px] text-neutral-500 mt-1">
                All community map listings are currently in good standing.
              </p>
            </div>
          ) : (
            reports.map((report) => {
              const piano = listings.find((l) => l.id === report.pianoId);
              const relatedPiano = report.relatedPianoId ? listings.find((l) => l.id === report.relatedPianoId) : undefined;
              const isSuggestion = report.type === "duplicate_add_info" || report.type === "duplicate_update_location";
              const isDuplicateFlag = report.type === "duplicate_new_listing";

              return (
                <div
                  key={report.id || report.pianoId + report.createdAt}
                  className="p-4 bg-neutral-900/60 border border-neutral-800 rounded-2xl space-y-3 hover:border-neutral-700 transition-all"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`p-1.5 rounded-lg border ${isSuggestion || isDuplicateFlag ? "bg-sky-500/10 text-sky-400 border-sky-500/20" : "bg-red-500/10 text-red-400 border-red-500/20"}`}>
                        {isSuggestion || isDuplicateFlag ? <Copy className="w-4 h-4" /> : <Flag className="w-4 h-4" />}
                      </span>
                      <div>
                        <h4 className="text-xs font-bold text-white">
                          {isSuggestion ? "Suggested Edit" : isDuplicateFlag ? "Possible Duplicate Serial" : "Reason"}: {report.reason}
                        </h4>
                        <p className="text-[10px] text-neutral-500">
                          Filed on {new Date(report.createdAt).toLocaleString()} by Reporter ID: {report.reporterUid.slice(0, 10)}...
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isSuggestion && piano && isOperator && (
                        <>
                          <button
                            onClick={() => openEditListing(piano, report)}
                            className="px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/20 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
                            title="Review the suggested change and apply it (or edit further first)"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Review &amp; Apply</span>
                          </button>
                          <button
                            onClick={() => handleDismissSuggestion(report)}
                            className="px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
                            title="Discard this suggestion"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Discard</span>
                          </button>
                        </>
                      )}
                      {!isSuggestion && piano && (
                        <button
                          onClick={() => handleRemovePin(piano.id, report.id)}
                          className="px-3 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
                          title="Remove pin from Community Map"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove Pin</span>
                        </button>
                      )}
                      {!isSuggestion && (
                        <button
                          onClick={() => handleDismissReport(report.id)}
                          className="px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
                          title="Dismiss report without removing pin"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Ignore Report</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {report.details && (
                    <div className="p-2.5 bg-neutral-950/80 rounded-xl text-xs text-neutral-300 border border-neutral-800/80">
                      <span className="text-[10px] uppercase font-bold text-neutral-500 block mb-0.5">Details:</span>
                      {report.details}
                    </div>
                  )}

                  {/* Suggested-change diff view */}
                  {isSuggestion && report.proposedChanges && piano && (
                    <div className="p-3 bg-neutral-950/50 rounded-xl border border-sky-500/20 space-y-1.5">
                      <span className="text-[10px] uppercase font-bold text-sky-400 block">Proposed change</span>
                      {Object.entries(report.proposedChanges).map(([field, proposedValue]) => {
                        const currentValue = (piano as any)[field];
                        if (proposedValue === currentValue) return null;
                        return (
                          <div key={field} className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="text-neutral-500 font-mono text-[10px] w-28 shrink-0">{field}:</span>
                            <span className="text-neutral-500 line-through">{String(currentValue ?? "—")}</span>
                            <ArrowRight className="w-3 h-3 text-neutral-600 shrink-0" />
                            <span className="text-emerald-400 font-semibold">{String(proposedValue ?? "—")}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Target Piano Preview */}
                  <div className="p-3 bg-neutral-950/50 rounded-xl border border-neutral-800/60 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-400">
                    {piano ? (
                      <>
                        <div>
                          <div className="font-semibold text-white">
                            {piano.brand} {piano.model} ({piano.type})
                          </div>
                          <div className="text-[10px] text-neutral-500 mt-0.5">
                            Privacy: <span className="text-amber-400 font-mono">{piano.privacyLevel}</span> • Owner ID: {piano.ownerUid}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isOperator && (
                            <button
                              onClick={() => openEditListing(piano)}
                              className="px-2.5 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border border-neutral-700 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
                              title="Edit this listing directly"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                          )}
                          {piano.latitude != null && piano.longitude != null && piano.privacyLevel !== "hidden" && (
                            <button
                              onClick={() => onFocusPianoOnMap(piano.id)}
                              className="px-2.5 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/20 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
                              title="Fly to this pin on the Community Map"
                            >
                              <MapPin className="w-3.5 h-3.5" />
                              <span>View Pin on Map</span>
                            </button>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="text-amber-500/80 text-xs italic">
                        Target listing has already been unshared or deleted.
                      </div>
                    )}
                  </div>

                  {/* Related listing (for duplicate_new_listing reports) */}
                  {isDuplicateFlag && relatedPiano && (
                    <div className="p-3 bg-neutral-950/50 rounded-xl border border-neutral-800/60 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-400">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-neutral-500 block mb-0.5">Original matching listing</span>
                        <div className="font-semibold text-white">
                          {relatedPiano.brand} {relatedPiano.model} ({relatedPiano.type})
                        </div>
                        <div className="text-[10px] text-neutral-500 mt-0.5">
                          Privacy: <span className="text-amber-400 font-mono">{relatedPiano.privacyLevel}</span> • Owner ID: {relatedPiano.ownerUid}
                        </div>
                      </div>
                      {relatedPiano.latitude != null && relatedPiano.longitude != null && relatedPiano.privacyLevel !== "hidden" && (
                        <button
                          onClick={() => onFocusPianoOnMap(relatedPiano.id)}
                          className="px-2.5 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/20 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>View on Map</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: USERS & PERMISSIONS (OPERATOR ONLY) */}
      {activeTab === "users" && isOperator && (
        <div className="space-y-3">
          {/* Search bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search user ID, username, or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-neutral-900 border border-neutral-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-amber-500/50"
            />
          </div>

          {isLoading && userRecords.length === 0 ? (
            <div className="py-12 text-center text-neutral-500 text-xs flex flex-col items-center gap-2">
              <Loader2 className="w-6 h-6 text-amber-500 animate-spin" />
              <span>Fetching community user records...</span>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-8 text-center text-neutral-500 text-xs border border-dashed border-neutral-800 rounded-2xl">
              No users matching search query.
            </div>
          ) : (
            <div className="space-y-2">
              {filteredUsers.map((user) => {
                const isPrimaryOp = user.email?.toLowerCase() === OPERATOR_EMAIL || user.username?.toLowerCase() === "elijah_seabaugh";

                return (
                  <div
                    key={user.uid}
                    className="p-3.5 bg-neutral-900/60 border border-neutral-800 rounded-2xl flex flex-wrap items-center justify-between gap-3 hover:border-neutral-700 transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-xl border ${
                        user.isBlocked 
                          ? "bg-red-500/10 text-red-400 border-red-500/20" 
                          : user.role === "operator" 
                          ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                          : user.role === "manager"
                          ? "bg-blue-500/10 text-blue-400 border-blue-500/20"
                          : "bg-neutral-800 text-neutral-400 border-neutral-700"
                      }`}>
                        {user.role === "operator" ? <Crown className="w-4 h-4" /> : <UserCog className="w-4 h-4" />}
                      </div>

                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-white flex items-center gap-1">
                            <span className="text-neutral-400 font-normal">Username:</span>
                            <span className="text-amber-400">{user.username || "Not set"}</span>
                          </span>

                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                            user.role === "operator"
                              ? "bg-amber-500/20 text-amber-400 border-amber-500/30"
                              : user.role === "manager"
                              ? "bg-blue-500/20 text-blue-400 border-blue-500/30"
                              : "bg-neutral-800 text-neutral-400 border-neutral-700"
                          }`}>
                            {user.role}
                          </span>

                          {user.isBlocked && (
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/30 flex items-center gap-1">
                              <UserX className="w-3 h-3" />
                              Blocked
                            </span>
                          )}
                        </div>

                        <div className="text-[11px] text-neutral-300 mt-1 flex flex-wrap items-center gap-2">
                          <span className="font-mono bg-neutral-950 px-2 py-0.5 rounded border border-neutral-800/80 text-neutral-300">
                            <span className="text-neutral-500 font-semibold font-sans">User ID:</span> {user.uid}
                          </span>
                          {user.email && (
                            <span className="text-neutral-400 text-[10px]">
                              • <strong className="text-neutral-500">Email:</strong> {user.email}
                            </span>
                          )}
                          <span className="text-neutral-500 text-[10px]">
                            • <strong className="text-neutral-400">Uploaded Pianos:</strong> {user.listingCount || 0}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Operator Control Actions */}
                    {!isPrimaryOp ? (
                      <div className="flex items-center gap-2 shrink-0">
                        {/* Promote / Demote Manager */}
                        <button
                          onClick={() => handleToggleManagerRole(user)}
                          className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                            user.role === "manager"
                              ? "bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border-neutral-700"
                              : "bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border-blue-500/20"
                          }`}
                        >
                          <UserCog className="w-3.5 h-3.5" />
                          <span>{user.role === "manager" ? "Demote to User" : "Promote to Manager"}</span>
                        </button>

                        {/* Block / Unblock User */}
                        <button
                          onClick={() => handleToggleBlockUser(user)}
                          className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                            user.isBlocked
                              ? "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/20"
                              : "bg-red-500/10 hover:bg-red-500/20 text-red-400 border-red-500/20"
                          }`}
                        >
                          {user.isBlocked ? <UserCheck className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
                          <span>{user.isBlocked ? "Unblock User" : "Block User"}</span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-[10px] text-amber-400 font-semibold italic">Primary Operator</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ALL PUBLISHED LISTINGS (OPERATOR ONLY) */}
      {activeTab === "listings" && isOperator && (
        <div className="space-y-2">
          {listings.length === 0 ? (
            <div className="py-8 text-center text-neutral-500 text-xs border border-dashed border-neutral-800 rounded-2xl">
              No published community map listings.
            </div>
          ) : (
            listings.map((l) => (
              <div
                key={l.id}
                className="p-3 bg-neutral-900/60 border border-neutral-800 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs hover:border-neutral-700 transition-all"
              >
                <div>
                  <div className="font-bold text-white flex items-center gap-2">
                    <span>{l.brand} {l.model}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      {l.privacyLevel}
                    </span>
                  </div>
                  <div className="text-[10px] text-neutral-500 mt-0.5">
                    Owner UID: {l.ownerUid} • Location Label: {l.locationLabel || "N/A"} • Shared: {new Date(l.sharedAt).toLocaleDateString()}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {l.latitude != null && l.longitude != null && l.privacyLevel !== "hidden" && (
                    <button
                      onClick={() => onFocusPianoOnMap(l.id)}
                      className="px-2.5 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/20 rounded-xl text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer"
                      title="Fly to this pin on the map"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>View on Map</span>
                    </button>
                  )}

                  <button
                    onClick={() => openEditListing(l)}
                    className="px-2.5 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border border-neutral-700 rounded-xl text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer"
                    title="Edit this listing"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>

                  <button
                    onClick={() => handleRemovePin(l.id)}
                    className="px-2.5 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-xl text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove Pin</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Edit Listing modal — used for both direct operator edits and "Review & Apply" on a suggestion */}
      {editingListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/80 p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 w-full max-w-md space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-300 flex items-center gap-2">
                <Pencil className="w-4 h-4 text-amber-500" />
                {editingReport ? "Review & Apply Suggestion" : "Edit Listing"}
              </h4>
              <button onClick={closeEditListing} className="text-neutral-500 hover:text-neutral-300 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Brand</label>
                <input
                  value={editForm.brand || ""}
                  onChange={(e) => setEditForm((f) => ({ ...f, brand: e.target.value }))}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-amber-500/40"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Model</label>
                <input
                  value={editForm.model || ""}
                  onChange={(e) => setEditForm((f) => ({ ...f, model: e.target.value }))}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-amber-500/40"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Type</label>
                <input
                  value={editForm.type || ""}
                  onChange={(e) => setEditForm((f) => ({ ...f, type: e.target.value }))}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-amber-500/40"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Year</label>
                <input
                  value={editForm.year || ""}
                  onChange={(e) => setEditForm((f) => ({ ...f, year: e.target.value }))}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-amber-500/40"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Condition</label>
              <input
                value={editForm.condition || ""}
                onChange={(e) => setEditForm((f) => ({ ...f, condition: e.target.value }))}
                className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-amber-500/40"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Location Label</label>
              <input
                value={editForm.locationLabel || ""}
                onChange={(e) => setEditForm((f) => ({ ...f, locationLabel: e.target.value }))}
                className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-amber-500/40"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Privacy Level</label>
              <select
                value={editForm.privacyLevel || "fuzzed"}
                onChange={(e) => setEditForm((f) => ({ ...f, privacyLevel: e.target.value as any }))}
                className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-amber-500/40"
              >
                <option value="exact">Exact Location</option>
                <option value="fuzzed">Approximate Location</option>
                <option value="hidden">No Pin</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Public Note</label>
              <textarea
                value={editForm.publicNote || ""}
                onChange={(e) => setEditForm((f) => ({ ...f, publicNote: e.target.value.slice(0, 500) }))}
                rows={3}
                className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-amber-500/40 resize-none"
              />
            </div>

            {editingReport?.details && (
              <div className="p-2.5 bg-sky-500/5 border border-sky-500/10 rounded-xl text-[11px] text-sky-300">
                <span className="text-[10px] uppercase font-bold text-sky-400 block mb-0.5">Suggested by reporter:</span>
                {editingReport.details}
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button
                onClick={closeEditListing}
                disabled={editSubmitting}
                className="flex-1 bg-neutral-950 border border-neutral-800 hover:border-neutral-700 text-neutral-400 text-xs font-bold py-3 rounded-xl transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveEditListing}
                disabled={editSubmitting}
                className="flex-1 flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold py-3 rounded-xl transition-all cursor-pointer disabled:opacity-50"
              >
                {editSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                <span>{editingReport ? "Apply & Resolve Report" : "Save Changes"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
