import { Link, useLocation, useSearchParams } from 'react-router-dom';

const PageNavbar = ({
    items = [],
    className = '',
}) => {
    const location = useLocation();
    const [searchParams] = useSearchParams();

    const currentTab = searchParams.get('tab');

    const activeTab = items.some((item) => item.value === currentTab)
        ? currentTab
        : items[0]?.value;

    return (
        <nav
            aria-label="Page Navigation"
            className={`bg-white/80 backdrop-blur-md rounded-2xl border border-black/5 shadow-sm p-2 mb-6 ${className}`}
        >
            <div className="flex items-center gap-1 overflow-x-auto">
                {items.map((item) => {
                    const isActive = activeTab === item.value;

                    const params = new URLSearchParams(searchParams);
                    params.set('tab', item.value);

                    return (
                        <Link
                            key={item.value}
                            to={{
                                pathname: location.pathname,
                                search: `?${params.toString()}`,
                            }}
                            aria-current={isActive ? 'page' : undefined}
                            className={`flex flex-shrink-0 items-center gap-2 px-4 py-2.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors duration-200 ${
                                isActive
                                    ? 'bg-purple-50 text-purple-600'
                                    : 'text-gray-600 hover:text-purple-600 hover:bg-purple-50'
                            }`}
                        >
                            {item.icon && (
                                <span aria-hidden="true">
                                    {item.icon}
                                </span>
                            )}

                            <span>{item.label}</span>
                        </Link>
                    );
                })}
            </div>
        </nav>
    );
};

export default PageNavbar;