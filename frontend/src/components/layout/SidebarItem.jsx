import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';

const SidebarItem = ({
    item,
    collapsed = false,
    onClick
}) => {

    const Icon = item.icon;

    return (
        <NavLink
            to={item.path}
            end={item.path === '/dashboard'}
            onClick={onClick}
            title={collapsed ? item.label : undefined}
            aria-label={collapsed ? item.label : undefined}
            className={({ isActive }) =>
                cn(
                    "group flex items-center gap-3",
                    "rounded-xl text-sm font-medium",
                    "transition-all duration-200",
                    "focus-visible:outline-none",
                    "focus-visible:ring-2",
                    "focus-visible:ring-indigo-500",

                    collapsed
                        ? "justify-center px-2 py-3"
                        : "px-3.5 py-2.5",

                    isActive
                        ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-500/20"
                        : "text-gray-600 hover:text-gray-900 hover:bg-gray-100/70"
                )
            }
        >
            {({ isActive }) => (
                <>
                    {Icon && (
                        <Icon
                            size={20}
                            aria-hidden="true"
                            className={cn(
                                "shrink-0 transition-colors",
                                isActive
                                    ? "text-white"
                                    : "text-gray-400 group-hover:text-purple-600"
                            )}
                        />
                    )}

                    {!collapsed && (
                        <span className="min-w-0 break-words">
                            {item.label}
                        </span>
                    )}
                </>
            )}
        </NavLink>
    );
};

export default SidebarItem;