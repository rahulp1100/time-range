import { Component, HostListener, Input, Output, EventEmitter } from '@angular/core';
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
  selector: 'app-time-scheduler',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './time-scheduler.component.html',
  styleUrl: './time-scheduler.component.css'
})
export class TimeSchedulerComponent {
  @Input() segments: TimeSegment[] = [];
  @Output() segmentsChange = new EventEmitter<TimeSegment[]>();
  
  startTime: string = '';
  endTime: string = '';
  startTimeInput: string = ''; 
  endTimeInput: string = '';  
  
  selection: { start: number; end: number } | null = null;
  editingSegment: TimeSegment | null = null;
  editingParentId: string | null = null;
  
  // Dragging state
  isDragging: boolean = false;
  dragType: 'selection' | 'move' | 'resize-start' | 'resize-end' | null = null;
  dragSegment: TimeSegment | null = null;
  dragParentId: string | null = null;
  dragStartX: number = 0;
  dragStartTime: number = 0;
  originalStart: number = 0;
  originalEnd: number = 0;
  dragThreshold: number = 5; // Minimum pixel movement to be considered a drag
  dragDistance: number = 0; // Track how far we've moved

  onTimeChange(): void {
    console.log('Time changed:', this.startTime, this.endTime);
  }

  calculateDuration(): number {
    if (!this.startTime || !this.endTime) {
      return 0;
    }
    
    const start = new Date(`1970-01-01T${this.startTime}:00`);
    const end = new Date(`1970-01-01T${this.endTime}:00`);
    
    // Handle case where end time is next day
    const endTime = end < start ? new Date(end.getTime() + 24 * 60 * 60 * 1000) : end;
    
    return (endTime.getTime() - start.getTime()) / (1000 * 60 * 60);
  }

  getPosition(hour: number, min: number): number {
    return (hour + min / 60) / 24 * 100;
  }

  getTimeFromPosition(percent: number): number {
    // Convert percentage position to time (in hours)
    return (percent / 100) * 24;
  }

  getHoursAndMinutes(time: number): { hours: number, minutes: number } {
    const hours = Math.floor(time);
    const minutes = Math.round((time - hours) * 60);
    return { hours, minutes };
  }

  getSelectionLeft(): number {
    if (!this.selection) return 0;
    return (Math.min(this.selection.start, this.selection.end) / 24) * 100;
  }

  getSelectionWidth(): number {
    if (!this.selection) return 0;
    return (Math.abs(this.selection.end - this.selection.start) / 24) * 100;
  }

  getBreakSegmentLeft(segment: TimeSegment, breakSeg: TimeSegment): number {
    const startPos = this.getPosition(segment.startHour, segment.startMin);
    const breakStartPos = this.getPosition(breakSeg.startHour, breakSeg.startMin);
    const segmentWidth = this.getPosition(segment.endHour, segment.endMin) - startPos;
    if (segmentWidth === 0) return 0;
    return ((breakStartPos - startPos) / segmentWidth) * 100;
  }

  getBreakSegmentWidth(segment: TimeSegment, breakSeg: TimeSegment): number {
    const startPos = this.getPosition(segment.startHour, segment.startMin);
    const segmentWidth = this.getPosition(segment.endHour, segment.endMin) - startPos;
    if (segmentWidth === 0) return 0;
    const breakStartPos = this.getPosition(breakSeg.startHour, breakSeg.startMin);
    const breakEndPos = this.getPosition(breakSeg.endHour, breakSeg.endMin);
    return ((breakEndPos - breakStartPos) / segmentWidth) * 100;
  }

  // Get break segments within the current selection
  getSelectionBreaks(): { left: number; width: number }[] {
    if (!this.selection) return [];
    
    const result: { left: number; width: number }[] = [];
    const selectionStart = Math.min(this.selection.start, this.selection.end);
    const selectionEnd = Math.max(this.selection.start, this.selection.end);
    
    // Check each segment for breaks that overlap with the selection
    for (const segment of this.segments) {
      // Skip segments that don't overlap with the selection
      const segmentStart = segment.startHour + segment.startMin / 60;
      const segmentEnd = segment.endHour + segment.endMin / 60;
      
      if (segmentEnd <= selectionStart || segmentStart >= selectionEnd) {
        continue;
      }
      
      // Check each break within the segment
      if (segment.breaks) {
        for (const breakSeg of segment.breaks) {
          const breakStart = breakSeg.startHour + breakSeg.startMin / 60;
          const breakEnd = breakSeg.endHour + breakSeg.endMin / 60;
          
          // Check if break overlaps with selection
          if (breakEnd > selectionStart && breakStart < selectionEnd) {
            // Calculate the visible portion of the break within the selection
            const visibleStart = Math.max(breakStart, selectionStart);
            const visibleEnd = Math.min(breakEnd, selectionEnd);
            
            // Convert to percentage positions relative to the entire timeline
            const left = (visibleStart / 24) * 100;
            const width = ((visibleEnd - visibleStart) / 24) * 100;
            
            result.push({ left, width });
          }
        }
      }
    }
    
    return result;
  }

  onAddBreakClick(): void {
    if (this.editingSegment) {
      this.addBreak(this.editingSegment);
      this.cancelEdit();
    }
  }

  formatTime(hour: number, min: number): string {
    const h = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    const m = min.toString().padStart(2, '0');
    const ampm = hour < 12 ? 'AM' : 'PM';
    return `${h}:${m} ${ampm}`;
  }

  // Timeline mouse events
  onTimelineMouseDown(event: MouseEvent): void {
    const timeline = event.currentTarget as HTMLElement;
    const rect = timeline.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const percent = (x / rect.width) * 100;
    const time = this.getTimeFromPosition(percent);
    
    this.isDragging = true;
    this.dragType = 'selection';
    this.dragStartX = x;
    this.dragStartTime = time;
    this.dragDistance = 0; // Reset drag distance
    
    // Initialize selection
    this.selection = {
      start: time,
      end: time
    };
    
    // Initialize input fields with the start time
    const startHM = this.getHoursAndMinutes(time);
    this.startTimeInput = this.formatTime(startHM.hours, startHM.minutes);
    this.endTimeInput = this.startTimeInput; // Initially same as start time
    
    event.preventDefault();
  }

  // Segment mouse events
  onSegmentMouseDown(event: MouseEvent, segment: TimeSegment, parentId: string | null, action: string): void {
    const timeline = (event.currentTarget as HTMLElement).closest('.timeline-container');
    if (!timeline) return;
    
    const rect = timeline.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const percent = (x / rect.width) * 100;
    const time = this.getTimeFromPosition(percent);
    
    this.isDragging = false; // Reset dragging state
    this.dragDistance = 0; // Reset drag distance
    this.dragType = action as any;
    this.dragSegment = segment;
    this.dragParentId = parentId;
    this.dragStartX = x;
    this.dragStartTime = time;
    
    // Store original values for move/resize operations
    if (action === 'move' || action === 'resize-start' || action === 'resize-end') {
      this.originalStart = segment.startHour + segment.startMin / 60;
      this.originalEnd = segment.endHour + segment.endMin / 60;
    }
    
    event.stopPropagation();
    event.preventDefault();
  }

  // New method to handle segment clicks with drag detection
  onSegmentClick(event: MouseEvent, segment: TimeSegment, parentId: string | null): void {
    // Only trigger edit if we're not in a dragging state
    if (!this.isDragging) {
      this.editSegment(segment, parentId);
    }
  }

  // Global mouse move handler
  @HostListener('document:mousemove', ['$event'])
  onMouseMove(event: MouseEvent): void {
    if (!this.dragType) return; // Only process if we have a drag type
    
    const timeline = document.querySelector('.timeline-container');
    if (!timeline) return;
    
    const rect = timeline.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const percent = Math.max(0, Math.min(100, (x / rect.width) * 100)); // Clamp between 0 and 100
    const time = this.getTimeFromPosition(percent);
    
    // Calculate drag distance
    this.dragDistance = Math.abs(x - this.dragStartX);
    
    // If we've moved beyond the threshold, we're dragging
    if (this.dragDistance > this.dragThreshold) {
      this.isDragging = true;
    }
    
    if (this.dragType === 'selection' && this.selection) {
      // Update selection
      this.selection.end = time;
      
      // Update the input fields with current selection
      const start = Math.min(this.selection.start, this.selection.end);
      const end = Math.max(this.selection.start, this.selection.end);
      
      const startHM = this.getHoursAndMinutes(start);
      const endHM = this.getHoursAndMinutes(end);
      
      this.startTimeInput = this.formatTime(startHM.hours, startHM.minutes);
      this.endTimeInput = this.formatTime(endHM.hours, endHM.minutes);
    } else if (this.dragType === 'move' && this.dragSegment) {
      // Move segment
      const timeDiff = time - this.dragStartTime;
      const newStart = this.originalStart + timeDiff;
      const newEnd = this.originalEnd + timeDiff;
      
      // Ensure segment stays within bounds
      if (newStart >= 0 && newEnd <= 24) {
        const start = this.getHoursAndMinutes(newStart);
        const end = this.getHoursAndMinutes(newEnd);
        
        this.dragSegment.startHour = start.hours;
        this.dragSegment.startMin = start.minutes;
        this.dragSegment.endHour = end.hours;
        this.dragSegment.endMin = end.minutes;
        
        // Emit changes
        this.emitSegmentsChange();
      }
    } else if (this.dragType === 'resize-start' && this.dragSegment) {
      // Resize segment start
      const newStart = Math.min(time, this.originalEnd - 0.25); // Prevent negative width
      const start = this.getHoursAndMinutes(newStart);
      
      this.dragSegment.startHour = start.hours;
      this.dragSegment.startMin = start.minutes;
      
      // Emit changes
      this.emitSegmentsChange();
    } else if (this.dragType === 'resize-end' && this.dragSegment) {
      // Resize segment end
      const newEnd = Math.max(time, this.originalStart + 0.25); // Prevent negative width
      const end = this.getHoursAndMinutes(newEnd);
      
      this.dragSegment.endHour = end.hours;
      this.dragSegment.endMin = end.minutes;
      
      // Emit changes
      this.emitSegmentsChange();
    }
  }

  // Global mouse up handler
  @HostListener('document:mouseup', ['$event'])
  onMouseUp(event: MouseEvent): void {
    // Store the drag type before resetting it
    const dragType = this.dragType;
    
    this.dragType = null;
    this.dragSegment = null;
    this.dragParentId = null;
    
    // If this was a selection operation, create a new segment
    if (this.selection && dragType === 'selection') {
      const start = Math.min(this.selection.start, this.selection.end);
      const end = Math.max(this.selection.start, this.selection.end);
      
      // Only create segment if there's a meaningful selection
      if (end - start > 0.1) {
        const startHM = this.getHoursAndMinutes(start);
        const endHM = this.getHoursAndMinutes(end);
        
        const newSegment: TimeSegment = {
          id: this.generateId(),
          name: `Schedule ${this.segments.length + 1}`,
          startHour: startHM.hours,
          startMin: startHM.minutes,
          endHour: endHM.hours,
          endMin: endHM.minutes,
          type: 'schedule',
          breaks: []
        };
        
        // Add new segment to the array
        this.segments = [...this.segments, newSegment];
        this.emitSegmentsChange();
        
        // Update input fields with the created segment's times
        this.startTimeInput = this.formatTime(startHM.hours, startHM.minutes);
        this.endTimeInput = this.formatTime(endHM.hours, endHM.minutes);
      } else {
        // Clear input fields if selection was too small
        this.startTimeInput = '';
        this.endTimeInput = '';
      }
    }
    this.selection = null;
  }

  editSegment(segment: TimeSegment, parentId: string | null): void {
    this.editingSegment = {...segment};
    this.editingParentId = parentId;
    
    if (!parentId) {  // parentId is null for schedule segments
      this.startTimeInput = this.formatTime(segment.startHour, segment.startMin);
      this.endTimeInput = this.formatTime(segment.endHour, segment.endMin);
    }
  }

  cancelEdit(): void {
    this.editingSegment = null;
    this.editingParentId = null;
  }

  clearTimeInputs(): void {
    this.startTimeInput = '';
    this.endTimeInput = '';
  }

  saveEdit(): void {
    if (!this.editingSegment) return;
    
    // Find and update the actual segment
    if (this.editingParentId) {
      // Editing a break segment
      const parent = this.segments.find(s => s.id === this.editingParentId);
      if (parent && parent.breaks) {
        const index = parent.breaks.findIndex(b => b.id === this.editingSegment!.id);
        if (index !== -1) {
          parent.breaks[index] = {...this.editingSegment};
        }
      }
    } else {
      // Editing a schedule segment
      const index = this.segments.findIndex(s => s.id === this.editingSegment!.id);
      if (index !== -1) {
        const updatedSegments = [...this.segments];
        updatedSegments[index] = {...this.editingSegment};
        this.segments = updatedSegments;
      }
    }
    
    this.emitSegmentsChange();
    this.cancelEdit();
  }

  deleteSegment(id: string, parentId: string | null): void {
    if (parentId) {
      // Delete a break segment
      const updatedSegments = this.segments.map(segment => {
        if (segment.id === parentId && segment.breaks) {
          return {
            ...segment,
            breaks: segment.breaks.filter(b => b.id !== id)
          };
        }
        return segment;
      });
      this.segments = updatedSegments;
    } else {
      // Delete a schedule segment
      this.segments = this.segments.filter(s => s.id !== id);
    }
    
    this.emitSegmentsChange();
    this.cancelEdit();
  }

  addBreak(segment: TimeSegment): void {
    if (!segment.breaks) {
      segment.breaks = [];
    }
    
    // Create a default break in the middle of the segment
    const segmentDuration = (segment.endHour + segment.endMin / 60) - (segment.startHour + segment.startMin / 60);
    const breakStart = (segment.startHour + segment.startMin / 60) + segmentDuration / 4;
    const breakEnd = breakStart + segmentDuration / 8;
    
    const start = this.getHoursAndMinutes(breakStart);
    const end = this.getHoursAndMinutes(breakEnd);
    
    const newBreak: TimeSegment = {
      id: this.generateId(),
      name: `Break ${segment.breaks.length + 1}`,
      startHour: start.hours,
      startMin: start.minutes,
      endHour: end.hours,
      endMin: end.minutes,
      type: 'break'
    };
    
    // Update the segment with the new break
    const updatedSegments = this.segments.map(seg => {
      if (seg.id === segment.id) {
        return {
          ...seg,
          breaks: [...(seg.breaks || []), newBreak]
        };
      }
      return seg;
    });
    
    this.segments = updatedSegments;
    this.emitSegmentsChange();
  }

  generateId(): string {
    return Math.random().toString(36).substr(2, 9);
  }

  getDataJSON(): string {
    return JSON.stringify(this.segments, null, 2);
  }
  
  private emitSegmentsChange(): void {
    this.segmentsChange.emit(this.segments);
  }
}