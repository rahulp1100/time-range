import { Component } from '@angular/core';
import { TimeSchedulerComponent } from '../time-scheduler/time-scheduler.component';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

interface TimeSegment {
  id: string;
  name: string;
  startHour: number;
  startMin: number;
  endHour: number;
  endMin: number;
  type: 'schedule' | 'break';
  breaks?: TimeSegment[];
}

@Component({
  selector: 'app-parent',
  standalone: true,
  imports: [CommonModule, FormsModule, TimeSchedulerComponent],
  templateUrl: './app-parent.component.html',
  styleUrl: './app-parent.component.css'
})
export class AppParentComponent {
  segments: TimeSegment[] = [
    {
      id: '1',
      name: 'Work Schedule',
      startHour: 9,
      startMin: 0,
      endHour: 17,
      endMin: 0,
      type: 'schedule',
      breaks: [
        {
          id: '1-1',
          name: 'Lunch Break',
          startHour: 12,
          startMin: 0,
          endHour: 13,
          endMin: 0,
          type: 'break'
        }
      ]
    }
  ];

  onSegmentsChange(segments: TimeSegment[]): void {
    console.log('Segments updated:', segments);
    this.segments = segments;
  }
}