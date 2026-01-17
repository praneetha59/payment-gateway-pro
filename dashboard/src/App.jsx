import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { CreditCard, RefreshCcw, CheckCircle, Clock, ArrowUpRight, Undo2 } from 'lucide-react';

function App() {
  const [data, setData] = useState({ payments: [], refunds: [] });

  const fetchStats = async () => {
    try {
      const res = await axios.get('http://localhost:8000/api/v1/dashboard/stats');
      setData(res.data);
    } catch (err) {
      console.error("Make sure your backend is running!", err);
    }
  };

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 5000); 
    return () => clearInterval(interval);
  }, []);

  // NEW: Refund Handler Function
  const handleRefund = async (paymentId, amount) => {
    const reason = window.prompt("Enter reason for refund:");
    if (!reason) return;

    try {
      // Calling your existing backend refund endpoint
      await axios.post('http://localhost:8000/api/v1/refunds', {
        payment_id: paymentId,
        amount: amount,
        reason: reason
      }, {
        headers: { 'x-api-key': 'key_test_abc123' } // Ensure this matches your DB
      });
      
      alert("Refund request submitted successfully!");
      fetchStats(); // Refresh data immediately
    } catch (err) {
      alert("Refund failed: " + (err.response?.data?.error || err.message));
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-12 font-sans text-slate-900">
      <div className="max-w-6xl mx-auto">
        <header className="mb-10 flex justify-between items-end">
          <div>
            <h1 className="text-4xl font-black tracking-tight">Gateway Pro</h1>
            <p className="text-slate-500 font-medium">Merchant Analytics Dashboard</p>
          </div>
          <div className="text-right hidden md:block">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">System Status</span>
            <div className="flex items-center text-green-500 font-bold">
                <div className="w-2 h-2 bg-green-500 rounded-full mr-2 animate-pulse"></div> Live
            </div>
          </div>
        </header>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          <StatCard title="Total Volume" value={data.payments.length} icon={<CreditCard size={20}/>} color="blue" />
          <StatCard title="Success Rate" value={`${data.payments.length > 0 ? ((data.payments.filter(p=>p.status==='success').length / data.payments.length) * 100).toFixed(0) : 0}%`} icon={<CheckCircle size={20}/>} color="green" />
          <StatCard title="Refunds" value={data.refunds.length} icon={<RefreshCcw size={20}/>} color="orange" />
        </div>

        {/* Transaction Table */}
        <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/60 overflow-hidden border border-slate-100">
          <div className="p-6 border-b border-slate-50 bg-white flex justify-between items-center">
            <h2 className="font-bold text-lg">Recent Transactions</h2>
            <button className="text-sm font-bold text-blue-600 hover:bg-blue-50 px-3 py-1 rounded-lg transition">View All</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50/50 text-slate-400 text-[10px] uppercase tracking-[0.15em] font-black">
                <tr>
                  <th className="px-8 py-4">Transaction ID</th>
                  <th className="px-8 py-4">Amount</th>
                  <th className="px-8 py-4">Order Ref</th>
                  <th className="px-8 py-4 text-center">Status</th>
                  <th className="px-8 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {data.payments.map(p => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors group">
                    <td className="px-8 py-5 font-mono text-xs text-slate-500">{p.id}</td>
                    <td className="px-8 py-5 font-bold text-slate-800">₹{p.amount} <span className="text-[10px] text-slate-300 font-medium">INR</span></td>
                    <td className="px-8 py-5 text-sm text-slate-500">{p.order_id}</td>
                    <td className="px-8 py-5 text-center">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        p.status === 'success' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                      }`}>
                        {p.status}
                      </span>
                    </td>
                    <td className="px-8 py-5 text-right">
                      {p.status === 'success' && (
                        <button 
                          onClick={() => handleRefund(p.id, p.amount)}
                          className="inline-flex items-center gap-1 bg-slate-900 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-all hover:bg-orange-600 active:scale-95"
                        >
                          <Undo2 size={12} /> REFUND
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

const StatCard = ({ title, value, icon, color }) => (
  <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 relative overflow-hidden">
    <div className={`absolute top-0 right-0 p-3 opacity-10 text-${color}-600`}>{icon}</div>
    <p className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-1">{title}</p>
    <p className="text-3xl font-black text-slate-900">{value}</p>
  </div>
);

export default App;