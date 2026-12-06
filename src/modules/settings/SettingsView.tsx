import React, { useState } from 'react';
import { useOrder } from '../../context/OrderContext';
import { 
  Settings, 
  Flame, 
  Ruler, 
  MessageSquare, 
  Layers, 
  CheckCircle2, 
  Save, 
  RotateCcw,
  ExternalLink,
  Database,
  Server,
  RefreshCw
} from 'lucide-react';
import { WHATSAPP_TEMPLATES } from '../../services/whatsappService';
import { ChecklistTemplateAdmin } from '../../components/ChecklistTemplateAdmin';
import { EcommerceAdminSettingsPanel } from '../../components/EcommerceAdminSettingsPanel';
import { ErpSecuritySessionsPanel } from '../../components/ErpSecuritySessionsPanel';
import { ErpBackupStatusPanel } from '../../components/ErpBackupStatusPanel';
import { ErpWhatsAppSettingsPanel } from '../../components/ErpWhatsAppSettingsPanel';

export const SettingsView: React.FC = () => {
  const { 
    order,
    showToast, 
    dbStatus, 
    checkDbHealth, 
    syncToDatabase, 
    isSyncing, 
    savedOrders,
    defaultWorkshopUnit,
    setDefaultWorkshopUnit,
  } = useOrder();

  // Settings states — initialize from defaultWorkshopUnit (global default for NEW orders)
  const [defaultUnit, setDefaultUnit] = useState<'in' | 'cm'>(() => defaultWorkshopUnit);
  const [blousePoints, setBlousePoints] = useState(1);
  const [kurtiPoints, setKurtiPoints] = useState(1.5);
  const [bottomPoints, setBottomPoints] = useState(1);
  const [sareePoints, setSareePoints] = useState(0.5);

  const [urgentSurcharge, setUrgentSurcharge] = useState(150);
  const [expressSurcharge, setExpressSurcharge] = useState(300);

  const [urgentDays, setUrgentDays] = useState(2);
  const [expressDays, setExpressDays] = useState(1);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    // FIX 4: Only update the global default unit for NEW orders.
    // NEVER call setMeasurementUnit() here — that would destructively convert
    // the active order's existing measurements without user consent.
    setDefaultWorkshopUnit(defaultUnit);
    showToast('Workshop ERP Settings saved successfully!', 'success');
  };

  return (
    <div className="w-full max-w-[1600px] mx-auto flex flex-col gap-6 px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
      
      {/* Top Banner */}
      <div className="bg-white text-[#0F172A] rounded-[10px] border border-[#E2E8F0] p-5 shadow-2xs flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[8px] bg-[#0F172A] text-white flex items-center justify-center shrink-0">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A]">
              Workshop &amp; System Settings
            </h1>
            <p className="text-sm text-[#64748B] mt-0.5">
              Priority surcharges, capacity points, measurement defaults, and WhatsApp communication rules
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSaveSettings} className="flex flex-col gap-6">
        
        {/* Section 1: Measurement Unit Configuration (Single-Column Vertical Layout) */}
        <div className="bg-white rounded-[10px] border border-[#E2E8F0] p-5 shadow-2xs flex flex-col gap-4">
          <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
            <Ruler className="w-5 h-5 text-[#0F172A]" />
            <h2 className="text-lg font-bold text-[#0F172A]">
              1. Measurement System Configuration
            </h2>
          </div>

          <div className="flex flex-col gap-1.5 w-full">
            <label className="text-sm font-semibold text-[#0F172A]">
              Default Measurement Unit for New Orders:
            </label>
            <select
              value={defaultUnit}
              onChange={(e) => setDefaultUnit(e.target.value as 'in' | 'cm')}
              className="w-full h-10 px-3.5 bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#2563EB] rounded-[8px] text-sm font-semibold text-[#0F172A] focus:outline-none cursor-pointer"
            >
              <option value="in">Inches (in) — Traditional Tailoring Standard</option>
              <option value="cm">Centimeters (cm) — Metric Standard</option>
            </select>
            <span className="text-xs text-[#475569]">
              Sets the default measurement unit applied to all <strong>NEW orders</strong> created from this point forward.
              Existing order measurements are never changed. To switch units on an active order, use the unit toggle on the Measurements page.
            </span>
          </div>
        </div>

        {/* Section 2: Priority Fee & Turnaround Days (Single-Column Vertical Layout) */}
        <div className="bg-white rounded-[10px] border border-[#E2E8F0] p-6 shadow-sm flex flex-col gap-4">
          <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
            <Flame className="w-6 h-6 text-amber-500" />
            <h2 className="text-xl font-black text-[#1E293B]">
              2. Priority Delivery Surcharges & Commitments
            </h2>
          </div>

          {/* Urgent Surcharge */}
          <div className="flex flex-col gap-1.5 w-full">
            <label className="text-[17px] font-bold text-[#1E293B]">
              URGENT Priority Fixed Surcharge (₹):
            </label>
            <input
              type="number"
              min="0"
              value={urgentSurcharge}
              onChange={(e) => setUrgentSurcharge(Number(e.target.value) || 0)}
              className="w-full min-h-[50px] px-4 bg-[#F8FAFC] border-2 border-[#E2E8F0] focus:border-[#1E293B] rounded-[8px] text-[17px] font-bold text-[#0F172A] focus:outline-none"
            />
          </div>

          {/* Urgent Days */}
          <div className="flex flex-col gap-1.5 w-full">
            <label className="text-[17px] font-bold text-[#1E293B]">
              URGENT Priority Expected Turnaround (Days):
            </label>
            <input
              type="number"
              min="1"
              value={urgentDays}
              onChange={(e) => setUrgentDays(Number(e.target.value) || 1)}
              className="w-full min-h-[50px] px-4 bg-[#F8FAFC] border-2 border-[#E2E8F0] focus:border-[#1E293B] rounded-[8px] text-[17px] font-bold text-[#0F172A] focus:outline-none"
            />
          </div>

          {/* Express Surcharge */}
          <div className="flex flex-col gap-1.5 w-full">
            <label className="text-[17px] font-bold text-[#1E293B]">
              EXPRESS Priority Fixed Surcharge (₹):
            </label>
            <input
              type="number"
              min="0"
              value={expressSurcharge}
              onChange={(e) => setExpressSurcharge(Number(e.target.value) || 0)}
              className="w-full min-h-[50px] px-4 bg-[#F8FAFC] border-2 border-[#E2E8F0] focus:border-[#1E293B] rounded-[8px] text-[17px] font-bold text-[#0F172A] focus:outline-none"
            />
          </div>

          {/* Express Days */}
          <div className="flex flex-col gap-1.5 w-full">
            <label className="text-[17px] font-bold text-[#1E293B]">
              EXPRESS Priority Expected Turnaround (Days):
            </label>
            <input
              type="number"
              min="1"
              value={expressDays}
              onChange={(e) => setExpressDays(Number(e.target.value) || 1)}
              className="w-full min-h-[50px] px-4 bg-[#F8FAFC] border-2 border-[#E2E8F0] focus:border-[#1E293B] rounded-[8px] text-[17px] font-bold text-[#0F172A] focus:outline-none"
            />
          </div>
        </div>

        {/* Section 3: Capacity Engine Workload Points (Single-Column Vertical Layout) */}
        <div className="bg-white rounded-[10px] border border-[#E2E8F0] p-6 shadow-sm flex flex-col gap-4">
          <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
            <Layers className="w-6 h-6 text-[#1E293B]" />
            <h2 className="text-xl font-black text-[#1E293B]">
              3. Garment Workload Points (Daily Capacity Engine)
            </h2>
          </div>

          <div className="flex flex-col gap-1.5 w-full">
            <label className="text-[17px] font-bold text-[#1E293B]">
              Blouse Workload Points (Simple to Designer):
            </label>
            <input
              type="number"
              step="0.5"
              min="0.5"
              value={blousePoints}
              onChange={(e) => setBlousePoints(Number(e.target.value) || 1)}
              className="w-full min-h-[50px] px-4 bg-[#F8FAFC] border-2 border-[#E2E8F0] focus:border-[#1E293B] rounded-[8px] text-[17px] font-bold text-[#0F172A] focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5 w-full">
            <label className="text-[17px] font-bold text-[#1E293B]">
              Kurti / Top Workload Points:
            </label>
            <input
              type="number"
              step="0.5"
              min="0.5"
              value={kurtiPoints}
              onChange={(e) => setKurtiPoints(Number(e.target.value) || 1)}
              className="w-full min-h-[50px] px-4 bg-[#F8FAFC] border-2 border-[#E2E8F0] focus:border-[#1E293B] rounded-[8px] text-[17px] font-bold text-[#0F172A] focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5 w-full">
            <label className="text-[17px] font-bold text-[#1E293B]">
              Salwar / Churidar / Bottom Workload Points:
            </label>
            <input
              type="number"
              step="0.5"
              min="0.5"
              value={bottomPoints}
              onChange={(e) => setBottomPoints(Number(e.target.value) || 1)}
              className="w-full min-h-[50px] px-4 bg-[#F8FAFC] border-2 border-[#E2E8F0] focus:border-[#1E293B] rounded-[8px] text-[17px] font-bold text-[#0F172A] focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5 w-full">
            <label className="text-[17px] font-bold text-[#1E293B]">
              Saree / Falls / Finishing Workload Points:
            </label>
            <input
              type="number"
              step="0.5"
              min="0.5"
              value={sareePoints}
              onChange={(e) => setSareePoints(Number(e.target.value) || 0.5)}
              className="w-full min-h-[50px] px-4 bg-[#F8FAFC] border-2 border-[#E2E8F0] focus:border-[#1E293B] rounded-[8px] text-[17px] font-bold text-[#0F172A] focus:outline-none"
            />
          </div>
        </div>

        {/* Section 4: WhatsApp Notification Templates Directory */}
        <div className="bg-white rounded-[10px] border border-[#E2E8F0] p-6 shadow-sm flex flex-col gap-4">
          <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
            <MessageSquare className="w-6 h-6 text-[#128C7E]" />
            <h2 className="text-xl font-black text-[#1E293B]">
              4. Active WhatsApp Notification Templates (9 Standard Tiers)
            </h2>
          </div>

          <div className="flex flex-col divide-y divide-slate-200">
            {Object.values(WHATSAPP_TEMPLATES).map((tpl, idx) => (
              <div key={tpl.id} className="py-3 flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#1E293B] text-[15px]">{tpl.title}</span>
                  <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded">Active</span>
                </div>
                <p className="text-xs text-[#475569] italic bg-[#F8FAFC] p-2.5 rounded-lg border border-[#E2E8F0] mt-1 whitespace-pre-line">
                  {tpl.defaultText(order)}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Section 5: Database & System Status (Admin Only) */}
        <div className="bg-white rounded-[10px] border border-[#E2E8F0] p-6 shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div className="flex items-center gap-2">
              <Database className="w-6 h-6 text-[#1E293B]" />
              <h2 className="text-xl font-black text-[#1E293B]">
                5. Database & System Status (Admin Area)
              </h2>
            </div>
            <span className={`text-xs px-2.5 py-1 rounded-[8px] font-black uppercase ${
              dbStatus?.connected ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
            }`}>
              {dbStatus?.connected ? 'Connected to MySQL' : 'Offline / Local Storage'}
            </span>
          </div>

          <div className="flex flex-col gap-3 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#F8FAFC] p-4 rounded-[10px] border border-[#E2E8F0]">
              <div>
                <span className="text-xs uppercase font-bold text-[#475569] block">Database Engine</span>
                <strong className="text-[#0F172A]">{dbStatus?.host || 'Hostinger MariaDB / MySQL'}</strong>
              </div>
              <div>
                <span className="text-xs uppercase font-bold text-[#475569] block">Database Name</span>
                <strong className="text-[#0F172A]">{dbStatus?.name || 'u728224207_City_garments'}</strong>
              </div>
              <div>
                <span className="text-xs uppercase font-bold text-[#475569] block">Total Orders Cached</span>
                <strong className="text-[#0F172A]">{savedOrders.length} Orders Recorded</strong>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => checkDbHealth()}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 rounded-[8px] text-xs sm:text-sm font-bold text-[#0F172A] flex items-center gap-2 cursor-pointer transition-colors"
              >
                <RefreshCw className="w-4 h-4 text-[#475569]" />
                <span>Test Database Ping</span>
              </button>

              <button
                type="button"
                disabled={!dbStatus?.connected || isSyncing}
                onClick={() => syncToDatabase()}
                className={`h-10 px-5 rounded-[8px] text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-2 shadow-2xs transition-colors ${
                  dbStatus?.connected 
                    ? 'bg-[#0F172A] hover:bg-[#1E293B] cursor-pointer' 
                    : 'bg-slate-400 cursor-not-allowed opacity-60'
                }`}
              >
                <Server className="w-4 h-4" />
                <span>{isSyncing ? 'Syncing to MariaDB...' : 'Sync All Orders to MariaDB'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Save Changes Button */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            className="h-11 px-6 rounded-[8px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm inline-flex items-center gap-2 shadow-2xs transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save All Configuration Changes</span>
          </button>
        </div>

      </form>

      {/* Checklist Template Administration */}
      <ChecklistTemplateAdmin />

      {/* E-Commerce Serviceability, COD & External Integrations */}
      <EcommerceAdminSettingsPanel />

      {/* Unified Persistent Sessions, Trusted Counter IPs & Security Events */}
      <ErpWhatsAppSettingsPanel />
      <ErpSecuritySessionsPanel />
      <ErpBackupStatusPanel />

    </div>
  );
};
