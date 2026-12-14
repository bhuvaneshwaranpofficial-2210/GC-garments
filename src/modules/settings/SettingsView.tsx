import React, { useEffect, useState } from 'react';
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
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  const getAuthHeaders = (): Record<string, string> => {
    const token =
      localStorage.getItem('giriraj_staff_token') ||
      localStorage.getItem('giriraj_auth_token') ||
      '';
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  useEffect(() => {
    let active = true;
    fetch('/api/erp/workshop-settings', {
      credentials: 'include',
      headers: getAuthHeaders(),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.settings) return;
        const s = data.settings;
        if (s.defaultUnit === 'cm' || s.defaultUnit === 'in') setDefaultUnit(s.defaultUnit);
        else if (s.defaultUnit === 'inch') setDefaultUnit('in');
        if (typeof s.blousePoints === 'number') setBlousePoints(s.blousePoints);
        if (typeof s.kurtiPoints === 'number') setKurtiPoints(s.kurtiPoints);
        if (typeof s.bottomPoints === 'number') setBottomPoints(s.bottomPoints);
        if (typeof s.sareePoints === 'number') setSareePoints(s.sareePoints);
        if (typeof s.urgentSurcharge === 'number') setUrgentSurcharge(s.urgentSurcharge);
        if (typeof s.expressSurcharge === 'number') setExpressSurcharge(s.expressSurcharge);
        if (typeof s.urgentDays === 'number') setUrgentDays(s.urgentDays);
        if (typeof s.expressDays === 'number') setExpressDays(s.expressDays);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    try {
      const res = await fetch('/api/erp/workshop-settings', {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          defaultUnit: defaultUnit === 'cm' ? 'cm' : 'inch',
          blousePoints,
          kurtiPoints,
          bottomPoints,
          sareePoints,
          urgentSurcharge,
          expressSurcharge,
          urgentDays,
          expressDays,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to save workshop settings');
      }
      // Only update the global default unit for NEW orders — never convert active order measurements
      setDefaultWorkshopUnit(defaultUnit);
      showToast('Workshop ERP Settings saved to database!', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to save workshop settings', 'warning');
    } finally {
      setIsSavingSettings(false);
    }
  };

  return (
    <div className="w-full max-w-[1600px] mx-auto flex flex-col gap-4 px-3 sm:px-5 lg:px-6 py-3.5 sm:py-4">
      
      {/* Top Banner */}
      <div className="bg-white text-[#111111] rounded-[10px] border border-[#EFE8D8] p-5 shadow-2xs flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[8px] bg-[#111111] text-white flex items-center justify-center shrink-0">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111111]">
              Workshop &amp; System Settings
            </h1>
            <p className="text-sm text-[#4A3E2D] mt-0.5">
              Priority surcharges, capacity points, measurement defaults, and WhatsApp communication rules
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSaveSettings} className="flex flex-col gap-6">
        
        {/* Section 1: Measurement Unit Configuration (Single-Column Vertical Layout) */}
        <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-5 shadow-2xs flex flex-col gap-4">
          <div className="flex items-center gap-2 border-b border-[#EFE8D8] pb-3">
            <Ruler className="w-5 h-5 text-[#111111]" />
            <h2 className="text-lg font-bold text-[#111111]">
              1. Measurement System Configuration
            </h2>
          </div>

          <div className="flex flex-col gap-1.5 w-full">
            <label className="text-sm font-semibold text-[#111111]">
              Default Measurement Unit for New Orders:
            </label>
            <select
              value={defaultUnit}
              onChange={(e) => setDefaultUnit(e.target.value as 'in' | 'cm')}
              className="w-full h-10 px-3.5 bg-[#FFFDF7] border border-[#EFE8D8] focus:border-[#B89545] rounded-[8px] text-sm font-semibold text-[#111111] focus:outline-none cursor-pointer"
            >
              <option value="in">Inches (in) — Traditional Tailoring Standard</option>
              <option value="cm">Centimeters (cm) — Metric Standard</option>
            </select>
            <span className="text-xs text-[#4A3E2D]">
              Sets the default measurement unit applied to all <strong>NEW orders</strong> created from this point forward.
              Existing order measurements are never changed. To switch units on an active order, use the unit toggle on the Measurements page.
            </span>
          </div>
        </div>

        {/* Section 2: Priority Fee & Turnaround Days (Single-Column Vertical Layout) */}
        <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-6 shadow-sm flex flex-col gap-4">
          <div className="flex items-center gap-2 border-b border-[#EFE8D8] pb-3">
            <Flame className="w-6 h-6 text-amber-500" />
            <h2 className="text-xl font-black text-[#1A1710]">
              2. Priority Delivery Surcharges & Commitments
            </h2>
          </div>

          {/* Urgent Surcharge */}
          <div className="flex flex-col gap-1.5 w-full">
            <label className="text-[17px] font-bold text-[#1A1710]">
              URGENT Priority Fixed Surcharge (₹):
            </label>
            <input
              type="number"
              min="0"
              value={urgentSurcharge}
              onChange={(e) => setUrgentSurcharge(Number(e.target.value) || 0)}
              className="w-full min-h-[50px] px-4 bg-[#FFFDF7] border-2 border-[#EFE8D8] focus:border-[#1A1710] rounded-[8px] text-[17px] font-bold text-[#111111] focus:outline-none"
            />
          </div>

          {/* Urgent Days */}
          <div className="flex flex-col gap-1.5 w-full">
            <label className="text-[17px] font-bold text-[#1A1710]">
              URGENT Priority Expected Turnaround (Days):
            </label>
            <input
              type="number"
              min="1"
              value={urgentDays}
              onChange={(e) => setUrgentDays(Number(e.target.value) || 1)}
              className="w-full min-h-[50px] px-4 bg-[#FFFDF7] border-2 border-[#EFE8D8] focus:border-[#1A1710] rounded-[8px] text-[17px] font-bold text-[#111111] focus:outline-none"
            />
          </div>

          {/* Express Surcharge */}
          <div className="flex flex-col gap-1.5 w-full">
            <label className="text-[17px] font-bold text-[#1A1710]">
              EXPRESS Priority Fixed Surcharge (₹):
            </label>
            <input
              type="number"
              min="0"
              value={expressSurcharge}
              onChange={(e) => setExpressSurcharge(Number(e.target.value) || 0)}
              className="w-full min-h-[50px] px-4 bg-[#FFFDF7] border-2 border-[#EFE8D8] focus:border-[#1A1710] rounded-[8px] text-[17px] font-bold text-[#111111] focus:outline-none"
            />
          </div>

          {/* Express Days */}
          <div className="flex flex-col gap-1.5 w-full">
            <label className="text-[17px] font-bold text-[#1A1710]">
              EXPRESS Priority Expected Turnaround (Days):
            </label>
            <input
              type="number"
              min="1"
              value={expressDays}
              onChange={(e) => setExpressDays(Number(e.target.value) || 1)}
              className="w-full min-h-[50px] px-4 bg-[#FFFDF7] border-2 border-[#EFE8D8] focus:border-[#1A1710] rounded-[8px] text-[17px] font-bold text-[#111111] focus:outline-none"
            />
          </div>
        </div>

        {/* Section 3: Capacity Engine Workload Points (Single-Column Vertical Layout) */}
        <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-6 shadow-sm flex flex-col gap-4">
          <div className="flex items-center gap-2 border-b border-[#EFE8D8] pb-3">
            <Layers className="w-6 h-6 text-[#1A1710]" />
            <h2 className="text-xl font-black text-[#1A1710]">
              3. Garment Workload Points (Daily Capacity Engine)
            </h2>
          </div>

          <div className="flex flex-col gap-1.5 w-full">
            <label className="text-[17px] font-bold text-[#1A1710]">
              Blouse Workload Points (Simple to Designer):
            </label>
            <input
              type="number"
              step="0.5"
              min="0.5"
              value={blousePoints}
              onChange={(e) => setBlousePoints(Number(e.target.value) || 1)}
              className="w-full min-h-[50px] px-4 bg-[#FFFDF7] border-2 border-[#EFE8D8] focus:border-[#1A1710] rounded-[8px] text-[17px] font-bold text-[#111111] focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5 w-full">
            <label className="text-[17px] font-bold text-[#1A1710]">
              Kurti / Top Workload Points:
            </label>
            <input
              type="number"
              step="0.5"
              min="0.5"
              value={kurtiPoints}
              onChange={(e) => setKurtiPoints(Number(e.target.value) || 1)}
              className="w-full min-h-[50px] px-4 bg-[#FFFDF7] border-2 border-[#EFE8D8] focus:border-[#1A1710] rounded-[8px] text-[17px] font-bold text-[#111111] focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5 w-full">
            <label className="text-[17px] font-bold text-[#1A1710]">
              Salwar / Churidar / Bottom Workload Points:
            </label>
            <input
              type="number"
              step="0.5"
              min="0.5"
              value={bottomPoints}
              onChange={(e) => setBottomPoints(Number(e.target.value) || 1)}
              className="w-full min-h-[50px] px-4 bg-[#FFFDF7] border-2 border-[#EFE8D8] focus:border-[#1A1710] rounded-[8px] text-[17px] font-bold text-[#111111] focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5 w-full">
            <label className="text-[17px] font-bold text-[#1A1710]">
              Saree / Falls / Finishing Workload Points:
            </label>
            <input
              type="number"
              step="0.5"
              min="0.5"
              value={sareePoints}
              onChange={(e) => setSareePoints(Number(e.target.value) || 0.5)}
              className="w-full min-h-[50px] px-4 bg-[#FFFDF7] border-2 border-[#EFE8D8] focus:border-[#1A1710] rounded-[8px] text-[17px] font-bold text-[#111111] focus:outline-none"
            />
          </div>
        </div>

        {/* Section 4: WhatsApp Notification Templates Directory */}
        <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-6 shadow-sm flex flex-col gap-4">
          <div className="flex items-center gap-2 border-b border-[#EFE8D8] pb-3">
            <MessageSquare className="w-6 h-6 text-[#128C7E]" />
            <h2 className="text-xl font-black text-[#1A1710]">
              4. Active WhatsApp Notification Templates (9 Standard Tiers)
            </h2>
          </div>

          <div className="flex flex-col divide-y divide-[#EFE8D8]">
            {Object.values(WHATSAPP_TEMPLATES).map((tpl, idx) => (
              <div key={tpl.id} className="py-3 flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#1A1710] text-[15px]">{tpl.title}</span>
                  <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded">Active</span>
                </div>
                <p className="text-xs text-[#4A3E2D] italic bg-[#FFFDF7] p-2.5 rounded-lg border border-[#EFE8D8] mt-1 whitespace-pre-line">
                  {tpl.defaultText(order)}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Section 5: Database & System Status (Admin Only) */}
        <div className="bg-white rounded-[10px] border border-[#EFE8D8] p-6 shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-3">
            <div className="flex items-center gap-2">
              <Database className="w-6 h-6 text-[#1A1710]" />
              <h2 className="text-xl font-black text-[#1A1710]">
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
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#FFFDF7] p-4 rounded-[10px] border border-[#EFE8D8]">
              <div>
                <span className="text-xs uppercase font-bold text-[#4A3E2D] block">Database Engine</span>
                <strong className="text-[#111111]">{dbStatus?.host || 'Hostinger MariaDB / MySQL'}</strong>
              </div>
              <div>
                <span className="text-xs uppercase font-bold text-[#4A3E2D] block">Database Name</span>
                <strong className="text-[#111111]">{dbStatus?.name || 'u728224207_City_garments'}</strong>
              </div>
              <div>
                <span className="text-xs uppercase font-bold text-[#4A3E2D] block">Total Orders Cached</span>
                <strong className="text-[#111111]">{savedOrders.length} Orders Recorded</strong>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => checkDbHealth()}
                className="px-4 py-2.5 bg-[#F5EBD0] hover:bg-[#F5EBD0] rounded-[8px] text-xs sm:text-sm font-bold text-[#111111] flex items-center gap-2 cursor-pointer transition-colors"
              >
                <RefreshCw className="w-4 h-4 text-[#4A3E2D]" />
                <span>Test Database Ping</span>
              </button>

              <button
                type="button"
                disabled={!dbStatus?.connected || isSyncing}
                onClick={() => syncToDatabase()}
                className={`h-10 px-5 rounded-[8px] text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-2 shadow-2xs transition-colors ${
                  dbStatus?.connected 
                    ? 'bg-[#111111] hover:bg-[#1A1710] cursor-pointer' 
                    : 'bg-[#F5EBD0] text-[#4A3E2D] cursor-not-allowed opacity-70'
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
            className="h-11 px-6 rounded-[8px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] font-semibold text-sm inline-flex items-center gap-2 shadow-2xs transition-colors cursor-pointer"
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
