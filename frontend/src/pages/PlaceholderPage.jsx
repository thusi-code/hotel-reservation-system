import ModernCard from '@/components/ui/ModernCard';
import PageHeader from '@/components/ui/PageHeader';

export default function PlaceholderPage({ title }) {
    return (
        <ModernCard
            variant="minimal"
            padding="medium"
            rounded="2xl"
            shadow="md"
            glow={false}
            hover={false}
        >
            <PageHeader
                title={title}
                centered={false}
                className="mb-0 sm:mb-0 md:mb-0"
            />
        </ModernCard>
    );
}
