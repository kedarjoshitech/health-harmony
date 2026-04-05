import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LucideIcon } from "lucide-react";

interface BadgeSelectorProps {
  title: string;
  description: string;
  icon: LucideIcon;
  items: string[];
  selected: string[];
  onToggle: (item: string) => void;
}

export const BadgeSelector = ({ title, description, icon: Icon, items, selected, onToggle }: BadgeSelectorProps) => (
  <Card>
    <CardHeader>
      <CardTitle className="flex items-center gap-2 text-lg">
        <Icon className="w-5 h-5 text-primary" /> {title}
      </CardTitle>
      <CardDescription>{description}</CardDescription>
    </CardHeader>
    <CardContent>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <Badge
            key={item}
            variant={selected.includes(item) ? "default" : "outline"}
            className="cursor-pointer transition-colors"
            onClick={() => onToggle(item)}
          >
            {item}
          </Badge>
        ))}
      </div>
    </CardContent>
  </Card>
);
