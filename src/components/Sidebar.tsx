import {
  Home,
  MessageSquareText,
  UtensilsCrossed,
  Library,
  ChefHat,
  Search,
  CalendarDays,
  HeartPulse,
  Bookmark,
  History,
  BookOpen,
  UserCircle,
  LogOut,
  X,
  Droplets,
} from 'lucide-react';
import type { AppTab, User } from '../types';

interface SidebarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenDashboardChatbot: () => void;
  onOpenIngredientSearch: () => void;
  user: User;
  onLogout: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

type SidebarItem = {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  tab?: AppTab;
  action?: 'chatbot' | 'search';
};

const NAV_ITEMS: SidebarItem[] = [
  { id: 'home', label: 'Home', icon: Home, tab: 'dashboard' },
  { id: 'thali', label: 'My Complete Thali', icon: UtensilsCrossed, tab: 'thali' },
  { id: 'sauces', label: 'Sauce Academy', icon: Droplets, tab: 'sauces' },
  { id: 'library', label: 'Recipe Library', icon: Library, tab: 'library' },
  { id: 'chatbot', label: 'AI Chatbot', icon: MessageSquareText, action: 'chatbot' },
  { id: 'generator', label: 'Recipe Generator', icon: ChefHat, tab: 'generator' },
  { id: 'search', label: 'Ingredient Search', icon: Search, action: 'search' },
  { id: 'planner', label: 'Weekly Meal Planner', icon: CalendarDays, tab: 'planner' },
  { id: 'nutrition', label: 'Nutrition Tracker', icon: HeartPulse, tab: 'nutrition' },
  { id: 'saved', label: 'Favourite Recipes', icon: Bookmark, tab: 'saved' },
  { id: 'history', label: 'Chat History', icon: History, tab: 'chat' },
  { id: 'knowledge', label: 'Knowledge Base', icon: BookOpen, tab: 'knowledge' },
  { id: 'profile', label: 'Profile', icon: UserCircle, tab: 'profile' },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  onOpenDashboardChatbot,
  onOpenIngredientSearch,
  user,
  onLogout,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleClick = (item: SidebarItem) => {
    if (item.action === 'chatbot') {
      onOpenDashboardChatbot();
    } else if (item.action === 'search') {
      onOpenIngredientSearch();
    } else if (item.tab) {
      onSelectTab(item.tab);
    }
    onCloseMobile();
  };

  const content = (
    <div className="flex flex-col h-full bg-[#F4F2EA] border-r border-[#E3DFD3] w-64">
      <div className="px-6 py-5 flex items-center justify-between border-b border-[#E3DFD3]">
        <div>
          <span className="font-display text-xl font-semibold tracking-tight text-[#1C241E] block leading-tight">
            SmartChef AI
          </span>
          <span className="text-[11px] text-[#4F5A51] block mt-0.5">
            Discover. Cook. Eat Healthy.
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-[#4F5A51] hover:bg-[#E8F1E8]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = Boolean(item.tab && activeTab === item.tab);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleClick(item)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#E8F1E8] text-[#1E4D38]'
                  : 'text-[#4F5A51] hover:bg-[#EAE7DC] hover:text-[#1C241E]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#2D6A4F]' : 'text-[#6B756D]'}`} strokeWidth={1.8} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#E3DFD3] space-y-3">
        <div className="px-2">
          <p className="text-sm font-semibold text-[#1C241E] truncate">{user.name}</p>
          <p className="text-xs text-[#6B756D] truncate">
            {user.preferred_language} · {user.dietary_preference}
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-[#4F5A51] hover:bg-[#FDF2EE] hover:text-[#9B3409] transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" strokeWidth={1.8} />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#1C241E]/40" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
